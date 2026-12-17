"""
Evidence-based land-cover provider combining OpenStreetMap Overpass spatial footprints
with documented evaluation demonstration zones when live Overpass is unavailable.

Design principles:
- Never fabricate random land-cover percentages.
- Never treat missing OSM building footprints as proof that no buildings exist.
- Never classify a parcel as built-up solely because it lies inside a city name.
- Clearly separate live spatial evidence from explicitly labelled demonstration datasets.
"""
from datetime import datetime, timezone
from typing import Any

import httpx
from pyproj import CRS, Transformer
from shapely.geometry import Polygon, box, shape
from shapely.ops import transform as shapely_transform, unary_union

from app.core.config import get_settings

# Documented reference evaluation areas in Pakistan (used ONLY when live Overpass is unreachable
# or explicitly requested via allow_demo_fallback=True, and strictly flagged as demonstration data).
DEMO_REFERENCE_ZONES = [
    {
        "name": "Faisalabad Agricultural Research Plains (AARI Reference Zone)",
        "bbox": (72.95, 31.32, 73.18, 31.48),  # (min_lng, min_lat, max_lng, max_lat)
        "source_dataset": "ESA WorldCover 2021 v200 Reference Sample (Faisalabad Cropland Zone — Demonstration)",
        "dataset_date": "2021-12-31",
        "spatial_resolution_m": 10.0,
        "composition": {
            "cropland": 84.0,
            "tree_cover": 6.0,
            "bare_sparse_vegetation": 5.0,
            "built_up": 2.0,
            "water_bodies": 3.0,
        },
        "soil_reference": {
            "soil_ph": 7.6,
            "sand_pct": 34.0,
            "silt_pct": 42.0,
            "clay_pct": 24.0,
            "soil_texture": "Loam",
            "soc_g_kg": 8.2,
            "elevation_m": 184.0,
            "slope_degrees": 0.6,
            "temp_c": 22.5,
            "source": "ISRIC SoilGrids v2.0 & Copernicus DEM Pre-cached Reference Sample (Faisalabad — Demonstration)",
        },
    },
    {
        "name": "Lahore Central Urban Built-Up Reference Zone",
        "bbox": (74.26, 31.46, 74.40, 31.59),
        "source_dataset": "ESA WorldCover 2021 v200 + OSM Footprints Reference Sample (Lahore Urban Zone — Demonstration)",
        "dataset_date": "2021-12-31",
        "spatial_resolution_m": 10.0,
        "composition": {
            "built_up": 86.0,
            "tree_cover": 5.0,
            "bare_sparse_vegetation": 6.0,
            "cropland": 3.0,
        },
        "soil_reference": {
            "soil_ph": 7.8,
            "sand_pct": 36.0,
            "silt_pct": 40.0,
            "clay_pct": 24.0,
            "soil_texture": "Loam",
            "soc_g_kg": 6.5,
            "elevation_m": 217.0,
            "slope_degrees": 0.9,
            "temp_c": 24.0,
            "source": "Copernicus DEM & Urban Reference Sample (Lahore — Demonstration)",
        },
    },
    {
        "name": "Islamabad Blue Area / F-6 Urban Reference Zone",
        "bbox": (73.03, 33.68, 73.11, 33.74),
        "source_dataset": "ESA WorldCover 2021 v200 + OSM Footprints Reference Sample (Islamabad Urban Zone — Demonstration)",
        "dataset_date": "2021-12-31",
        "spatial_resolution_m": 10.0,
        "composition": {
            "built_up": 78.0,
            "tree_cover": 14.0,
            "grassland": 5.0,
            "bare_sparse_vegetation": 3.0,
        },
        "soil_reference": {
            "soil_ph": 7.4,
            "sand_pct": 32.0,
            "silt_pct": 41.0,
            "clay_pct": 27.0,
            "soil_texture": "Clay Loam",
            "soc_g_kg": 10.4,
            "elevation_m": 540.0,
            "slope_degrees": 2.4,
            "temp_c": 21.0,
            "source": "Copernicus DEM & Urban Reference Sample (Islamabad — Demonstration)",
        },
    },
]


def match_demo_reference_zone(centroid_lat: float, centroid_lng: float) -> dict[str, Any] | None:
    for zone in DEMO_REFERENCE_ZONES:
        min_lng, min_lat, max_lng, max_lat = zone["bbox"]
        if min_lng <= centroid_lng <= max_lng and min_lat <= centroid_lat <= max_lat:
            return zone
    return None


def _utm_crs_for_point(lat: float, lng: float) -> CRS:
    zone = int((lng + 180.0) // 6.0) + 1
    epsg = (32600 if lat >= 0 else 32700) + zone
    return CRS.from_epsg(epsg)


def _classify_osm_tags(tags: dict[str, str]) -> str | None:
    if not tags:
        return None
    if tags.get("building"):
        return "built_up"
    landuse = tags.get("landuse", "")
    natural = tags.get("natural", "")
    leisure = tags.get("leisure", "")

    if landuse in {"residential", "commercial", "industrial", "retail", "construction", "institutional"}:
        return "built_up"
    if landuse in {"farmland", "farm", "orchard", "vineyard", "allotments", "greenhouse_horticulture", "plant_nursery"}:
        return "cropland"
    if landuse in {"forest", "wood"} or natural in {"wood", "forest", "tree_row"}:
        return "tree_cover"
    if landuse in {"meadow", "grass", "pasture"} or natural in {"grassland", "heath", "scrub"} or leisure in {"park", "pitch"}:
        return "grassland"
    if natural in {"bare_rock", "sand", "scree", "shingle"} or landuse in {"brownfield", "quarry"}:
        return "bare_sparse_vegetation"
    if natural in {"water", "wetland"} or tags.get("waterway") or landuse == "reservoir":
        return "water_bodies"
    return None


async def fetch_osm_land_cover(
    polygon_geojson: dict[str, Any],
    area_sqm: float,
    centroid_lat: float,
    centroid_lng: float,
    bounding_box: list[float],
) -> dict[str, Any]:
    """
    Query OpenStreetMap Overpass API for mapped building footprints and land-use polygons
    intersecting the parcel bounding box, then compute exact projected geometric intersection areas.
    """
    settings = get_settings()
    if not settings.external_providers_enabled:
        return {"available": False, "reason": "External Overpass land-cover provider disabled."}

    min_lng, min_lat, max_lng, max_lat = bounding_box
    overpass_query = f"""
    [out:json][timeout:10];
    (
      way["building"]({min_lat},{min_lng},{max_lat},{max_lng});
      way["landuse"]({min_lat},{min_lng},{max_lat},{max_lng});
      way["natural"]({min_lat},{min_lng},{max_lat},{max_lng});
      way["leisure"]({min_lat},{min_lng},{max_lat},{max_lng});
    );
    out body geom;
    """

    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.post(
                settings.overpass_api_url,
                data={"data": overpass_query},
                headers={"User-Agent": "AeroGreen-FYP-SmartAg/1.0"},
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        return {"available": False, "reason": f"OpenStreetMap Overpass API unreachable: {type(exc).__name__}"}

    elements = data.get("elements") or []
    parcel_wgs = shape(polygon_geojson)
    utm_crs = _utm_crs_for_point(centroid_lat, centroid_lng)
    to_utm = Transformer.from_crs(CRS.from_epsg(4326), utm_crs, always_xy=True).transform
    parcel_utm = shapely_transform(to_utm, parcel_wgs)
    parcel_area = max(parcel_utm.area, area_sqm, 1.0)

    geoms_by_class: dict[str, list[Polygon]] = {
        "built_up": [],
        "cropland": [],
        "tree_cover": [],
        "grassland": [],
        "bare_sparse_vegetation": [],
        "water_bodies": [],
    }
    building_count = 0

    for elem in elements:
        geom_pts = elem.get("geometry") or []
        if len(geom_pts) < 4:
            continue
        tags = elem.get("tags") or {}
        category = _classify_osm_tags(tags)
        if not category:
            continue

        ring = [(pt["lon"], pt["lat"]) for pt in geom_pts if "lon" in pt and "lat" in pt]
        if len(ring) < 4:
            continue
        if ring[0] != ring[-1]:
            ring.append(ring[0])
        try:
            feat_poly = Polygon(ring)
            if not feat_poly.is_valid:
                feat_poly = feat_poly.buffer(0)
            if feat_poly.is_empty or not feat_poly.intersects(parcel_wgs):
                continue
            clipped = parcel_utm.intersection(shapely_transform(to_utm, feat_poly))
            if clipped.is_empty or clipped.area <= 0.5:
                continue
            geoms_by_class[category].append(clipped)
            if tags.get("building"):
                building_count += 1
        except Exception:
            continue

    # Resolve overlapping geometries by priority: built_up > water_bodies > cropland > tree_cover > grassland > bare.
    priority_order = [
        "built_up",
        "water_bodies",
        "cropland",
        "tree_cover",
        "grassland",
        "bare_sparse_vegetation",
    ]
    claimed_union = None
    class_areas: dict[str, float] = {}

    for cls in priority_order:
        if not geoms_by_class[cls]:
            continue
        merged = unary_union(geoms_by_class[cls])
        if claimed_union is not None:
            merged = merged.difference(claimed_union)
        if not merged.is_empty and merged.area > 0.5:
            class_areas[cls] = float(merged.area)
            claimed_union = merged if claimed_union is None else unary_union([claimed_union, merged])

    mapped_area = sum(class_areas.values())
    valid_coverage_pct = round(min(100.0, (mapped_area / parcel_area) * 100.0), 2)
    unknown_area = max(0.0, parcel_area - mapped_area)
    unknown_pct = round(max(0.0, 100.0 - valid_coverage_pct), 2)

    categories: list[dict[str, Any]] = []
    for cls, cls_area in sorted(class_areas.items(), key=lambda x: x[1], reverse=True):
        pct = round((cls_area / parcel_area) * 100.0, 2)
        categories.append(
            {
                "category": cls,
                "percentage": pct,
                "area_sqm": round(cls_area, 2),
            }
        )

    if unknown_pct > 0.1 or not categories:
        categories.append(
            {
                "category": "unknown_unmapped",
                "percentage": unknown_pct if categories else 100.0,
                "area_sqm": round(unknown_area if categories else parcel_area, 2),
            }
        )

    return {
        "available": True,
        "is_demonstration": False,
        "source_dataset": "OpenStreetMap Vector Footprints & Land-Use (Overpass API, ODbL)",
        "dataset_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "spatial_resolution_m": 2.0,
        "valid_coverage_pct": valid_coverage_pct,
        "unknown_coverage_pct": unknown_pct if categories else 100.0,
        "building_footprints_intersected": building_count,
        "categories": categories,
        "uncertainty_note": (
            "OpenStreetMap coverage varies by region in Pakistan. Absence of mapped building footprints "
            "or farmland tags does NOT prove the absence of structures or crops; unmapped area is explicitly "
            "reported as 'unknown_unmapped'."
        ),
    }
