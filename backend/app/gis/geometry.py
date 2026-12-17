"""Authoritative polygon validation and geodesic/PostGIS metric calculations."""
from datetime import datetime, timezone
import json
import math
from typing import Any

from pyproj import Geod
from shapely.geometry import Polygon, mapping, shape
from shapely.validation import explain_validity
from sqlalchemy import text
from sqlalchemy.orm import Session

# Standard WGS84 ellipsoid for accurate geodesic distance and area calculations.
WGS84_GEOD = Geod(ellps="WGS84")

# Documented Pakistan Federal/Punjab Revenue conversion standard:
# 1 Acre = 4046.8564224 m² = 8 Kanals; 1 Kanal = 20 Marlas = 505.8570528 m²;
# 1 Marla = 272.25 sq ft = 25.29285264 m² (distinct from 225 sq ft urban housing marla).
SQM_PER_HECTARE = 10_000.0
SQM_PER_ACRE = 4_046.8564224
SQM_PER_KANAL = 505.8570528
SQM_PER_MARLA = 25.29285264
UNIT_CONVERSION_CONVENTION = (
    "Pakistan Revenue Standard (Punjab/Federal): 1 Acre = 8 Kanals = 160 Marlas "
    "(1 Marla = 272.25 sq ft = 25.2929 m², 1 Kanal = 505.8571 m²)."
)

MIN_VERTICES = 3
MAX_VERTICES = 500
MIN_AREA_SQM = 10.0
MAX_AREA_SQM = 500_000_000.0  # 50,000 hectares safety ceiling for single parcel


class PolygonValidationError(ValueError):
    def __init__(self, message: str, issues: list[str] | None = None):
        super().__init__(message)
        self.issues = issues or [message]


def _close_ring(coords: list[list[float]]) -> list[list[float]]:
    if not coords:
        return coords
    if coords[0][0] != coords[-1][0] or coords[0][1] != coords[-1][1]:
        return [*coords, list(coords[0])]
    return coords


def validate_and_normalize_geojson_polygon(geojson: dict[str, Any]) -> tuple[Polygon, dict[str, Any], list[list[float]]]:
    """
    Validate a GeoJSON Polygon (coordinates in [longitude, latitude] order).
    Returns (shapely_polygon, normalized_geojson, unique_vertices_lng_lat).
    """
    issues: list[str] = []
    if not isinstance(geojson, dict):
        raise PolygonValidationError("Polygon geometry must be a GeoJSON object.")

    if geojson.get("type") != "Polygon":
        raise PolygonValidationError("Geometry type must be 'Polygon'.")

    rings = geojson.get("coordinates")
    if not isinstance(rings, list) or len(rings) == 0 or not isinstance(rings[0], list):
        raise PolygonValidationError("Polygon must contain a valid outer coordinate ring.")

    outer_ring = rings[0]
    cleaned: list[list[float]] = []

    for idx, pt in enumerate(outer_ring):
        if not isinstance(pt, (list, tuple)) or len(pt) < 2:
            issues.append(f"Vertex {idx + 1} must be a [longitude, latitude] pair.")
            continue
        try:
            lng = float(pt[0])
            lat = float(pt[1])
        except (TypeError, ValueError):
            issues.append(f"Vertex {idx + 1} contains non-numeric coordinates.")
            continue

        if not (math.isfinite(lng) and math.isfinite(lat)):
            issues.append(f"Vertex {idx + 1} contains non-finite coordinates.")
            continue
        if not (-180.0 <= lng <= 180.0):
            issues.append(f"Vertex {idx + 1} longitude ({lng}) is outside [-180, 180].")
        if not (-90.0 <= lat <= 90.0):
            issues.append(f"Vertex {idx + 1} latitude ({lat}) is outside [-90, 90].")

        # Reject duplicate consecutive points (except valid final closing vertex).
        if cleaned and cleaned[-1][0] == lng and cleaned[-1][1] == lat:
            if idx != len(outer_ring) - 1:
                issues.append(f"Duplicate consecutive coordinate at vertex {idx + 1}.")
            continue
        cleaned.append([round(lng, 7), round(lat, 7)])

    if issues:
        raise PolygonValidationError("Invalid polygon coordinates.", issues)

    # Extract distinct open vertices (without closing repeat).
    unique_vertices = cleaned[:-1] if len(cleaned) > 1 and cleaned[0] == cleaned[-1] else cleaned

    if len(unique_vertices) < MIN_VERTICES:
        raise PolygonValidationError(
            f"Polygon must have at least {MIN_VERTICES} distinct vertices.",
            [f"At least {MIN_VERTICES} distinct vertices are required; received {len(unique_vertices)}."],
        )

    if len(unique_vertices) > MAX_VERTICES:
        raise PolygonValidationError(
            f"Polygon exceeds maximum allowed limit of {MAX_VERTICES} vertices.",
            [f"Maximum {MAX_VERTICES} vertices allowed; received {len(unique_vertices)}."],
        )

    closed_ring = _close_ring(unique_vertices)
    normalized_geojson = {
        "type": "Polygon",
        "coordinates": [closed_ring],
    }

    poly = shape(normalized_geojson)
    if not isinstance(poly, Polygon) or poly.is_empty:
        raise PolygonValidationError("Geometry could not be constructed as a valid Polygon.")

    if not poly.is_valid:
        reason = explain_validity(poly)
        raise PolygonValidationError(
            f"Polygon boundary is invalid (possible self-intersection): {reason}",
            [f"Geometry topology error: {reason}"],
        )

    # Check geodesic area bounds.
    geod_area, _ = WGS84_GEOD.geometry_area_perimeter(poly)
    area_sqm = abs(geod_area)
    if area_sqm < MIN_AREA_SQM:
        raise PolygonValidationError(
            f"Polygon area ({area_sqm:.2f} m²) is too small; minimum is {MIN_AREA_SQM:.0f} m².",
            [f"Non-zero polygon area of at least {MIN_AREA_SQM:.0f} m² is required."],
        )
    if area_sqm > MAX_AREA_SQM:
        raise PolygonValidationError(
            "Polygon area exceeds single-parcel maximum limit (50,000 hectares).",
            ["Polygon area exceeds maximum supported parcel size of 50,000 hectares."],
        )

    return poly, normalized_geojson, unique_vertices


def compute_polygon_metrics(
    geojson: dict[str, Any],
    db: Session | None = None,
) -> dict[str, Any]:
    """
    Compute authoritative polygon metrics.
    When a PostgreSQL/PostGIS session is supplied, area, perimeter, validity,
    and centroid are computed directly via PostGIS geography functions (ST_Area,
    ST_Perimeter, ST_IsValid, ST_Centroid, ST_PointOnSurface).
    """
    poly, normalized_geojson, unique_vertices = validate_and_normalize_geojson_polygon(geojson)
    geojson_str = json.dumps(normalized_geojson)

    if db is not None:
        row = db.execute(
            text(
                """
                WITH g AS (
                    SELECT ST_SetSRID(ST_GeomFromGeoJSON(:geojson), 4326) AS geom
                )
                SELECT
                    ST_IsValid(geom) AS is_valid,
                    ST_IsValidReason(geom) AS valid_reason,
                    ST_Area(geom::geography) AS area_sqm,
                    ST_Perimeter(geom::geography) AS perimeter_m,
                    ST_Y(ST_Centroid(geom)) AS centroid_lat,
                    ST_X(ST_Centroid(geom)) AS centroid_lng,
                    ST_Y(ST_PointOnSurface(geom)) AS interior_lat,
                    ST_X(ST_PointOnSurface(geom)) AS interior_lng
                FROM g
                """
            ),
            {"geojson": geojson_str},
        ).mappings().one()

        if not row["is_valid"]:
            raise PolygonValidationError(
                f"PostGIS rejected polygon geometry: {row['valid_reason']}",
                [str(row["valid_reason"])],
            )
        area_sqm = float(row["area_sqm"])
        perimeter_m = float(row["perimeter_m"])
        centroid_lat = float(row["centroid_lat"])
        centroid_lng = float(row["centroid_lng"])
        interior_lat = float(row["interior_lat"])
        interior_lng = float(row["interior_lng"])
        calculation_engine = "PostGIS ST_Area/ST_Perimeter (WGS84 Geography)"
    else:
        geod_area, geod_perim = WGS84_GEOD.geometry_area_perimeter(poly)
        area_sqm = abs(float(geod_area))
        perimeter_m = abs(float(geod_perim))
        centroid = poly.centroid
        interior = poly.representative_point()
        centroid_lat = float(centroid.y)
        centroid_lng = float(centroid.x)
        interior_lat = float(interior.y)
        interior_lng = float(interior.x)
        calculation_engine = "PyProj WGS84 Geodesic"

    # Compute individual geodesic boundary segment lengths in meters.
    closed_ring = normalized_geojson["coordinates"][0]
    segment_lengths_m: list[float] = []
    for i in range(len(closed_ring) - 1):
        lon1, lat1 = closed_ring[i]
        lon2, lat2 = closed_ring[i + 1]
        _, _, dist_m = WGS84_GEOD.inv(lon1, lat1, lon2, lat2)
        segment_lengths_m.append(round(float(dist_m), 2))

    min_lng, min_lat, max_lng, max_lat = poly.bounds

    return {
        "is_valid": True,
        "validation_message": "Valid WGS84 polygon geometry.",
        "calculation_engine": calculation_engine,
        "unit_conversion_convention": UNIT_CONVERSION_CONVENTION,
        "area_sqm": round(area_sqm, 2),
        "area_hectares": round(area_sqm / SQM_PER_HECTARE, 4),
        "area_acres": round(area_sqm / SQM_PER_ACRE, 4),
        "area_kanals": round(area_sqm / SQM_PER_KANAL, 3),
        "area_marlas": round(area_sqm / SQM_PER_MARLA, 2),
        "perimeter_m": round(perimeter_m, 2),
        "perimeter_km": round(perimeter_m / 1000.0, 4),
        "vertex_count": len(unique_vertices),
        "centroid": {"latitude": round(centroid_lat, 6), "longitude": round(centroid_lng, 6)},
        "point_on_surface": {"latitude": round(interior_lat, 6), "longitude": round(interior_lng, 6)},
        "bounding_box": [round(min_lng, 6), round(min_lat, 6), round(max_lng, 6), round(max_lat, 6)],
        "segment_lengths_m": segment_lengths_m,
        "vertices": [
            {"index": i + 1, "latitude": pt[1], "longitude": pt[0]}
            for i, pt in enumerate(unique_vertices)
        ],
        "geojson": normalized_geojson,
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
        "legal_boundary_disclaimer": (
            "User-drawn boundaries are for agricultural planning only and do not represent "
            "verified legal land ownership or cadastral survey boundaries."
        ),
    }


def wkb_to_geojson_polygon(geom_wkb) -> dict[str, Any]:
    from geoalchemy2.shape import to_shape

    shapely_geom = to_shape(geom_wkb)
    return mapping(shapely_geom)
