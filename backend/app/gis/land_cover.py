"""Land-cover aggregation, constructed-area detection, and resolution diagnostics."""
from typing import Any

from app.gis.providers.land_cover_provider import (
    fetch_osm_land_cover,
    match_demo_reference_zone,
)

# Thresholds for constructed-area warnings and mixed-use differentiation.
BUILT_UP_WARNING_THRESHOLD_PCT = 5.0
BUILT_UP_DOMINANT_EXCLUSION_PCT = 70.0


async def analyze_land_cover(
    polygon_geojson: dict[str, Any],
    metrics: dict[str, Any],
    allow_demo_fallback: bool = True,
) -> dict[str, Any]:
    area_sqm = float(metrics["area_sqm"])
    centroid = metrics["centroid"]
    bbox = metrics["bounding_box"]

    live_result = await fetch_osm_land_cover(
        polygon_geojson=polygon_geojson,
        area_sqm=area_sqm,
        centroid_lat=centroid["latitude"],
        centroid_lng=centroid["longitude"],
        bounding_box=bbox,
    )

    is_demo = False
    chosen = live_result

    # If live Overpass is unavailable OR returned 0% mapped coverage while inside a documented
    # evaluation reference zone, optionally attach clearly labelled demonstration reference data.
    live_has_evidence = live_result.get("available") and float(live_result.get("valid_coverage_pct") or 0.0) > 0.0
    if not live_has_evidence and allow_demo_fallback:
        demo_zone = match_demo_reference_zone(centroid["latitude"], centroid["longitude"])
        if demo_zone is not None:
            is_demo = True
            categories = []
            for cat, pct in demo_zone["composition"].items():
                categories.append(
                    {
                        "category": cat,
                        "percentage": float(pct),
                        "area_sqm": round(area_sqm * (float(pct) / 100.0), 2),
                    }
                )
            chosen = {
                "available": True,
                "is_demonstration": True,
                "source_dataset": demo_zone["source_dataset"],
                "dataset_date": demo_zone["dataset_date"],
                "spatial_resolution_m": demo_zone["spatial_resolution_m"],
                "valid_coverage_pct": round(sum(c["percentage"] for c in categories), 2),
                "unknown_coverage_pct": round(max(0.0, 100.0 - sum(c["percentage"] for c in categories)), 2),
                "categories": categories,
                "uncertainty_note": (
                    f"DEMONSTRATION DATA ({demo_zone['name']}): Live OpenStreetMap/raster evidence was "
                    "unavailable or unmapped for this parcel; showing documented ESA WorldCover 2021 "
                    "reference sample for FYP evaluation."
                ),
            }

    if not chosen.get("available"):
        return {
            "status": "unavailable",
            "is_demonstration": False,
            "categories": [],
            "constructed_area_detected": False,
            "built_up_percentage": None,
            "built_up_area_sqm": None,
            "constructed_warning_message": None,
            "resolution_warning": None,
            "source_dataset": "Unavailable",
            "dataset_date": None,
            "spatial_resolution_m": None,
            "valid_coverage_pct": 0.0,
            "unknown_coverage_pct": 100.0,
            "uncertainty_note": chosen.get("reason", "Land-cover dataset unavailable."),
        }

    categories = chosen.get("categories") or []
    built_up_entry = next((c for c in categories if c["category"] == "built_up"), None)
    built_up_pct = float(built_up_entry["percentage"]) if built_up_entry else 0.0
    built_up_area_sqm = float(built_up_entry["area_sqm"]) if built_up_entry else 0.0

    constructed_detected = built_up_pct >= BUILT_UP_WARNING_THRESHOLD_PCT
    warning_msg = None
    if built_up_pct >= BUILT_UP_DOMINANT_EXCLUSION_PCT:
        warning_msg = (
            f"Constructed / built-up area covers an estimated {built_up_pct:.1f}% "
            f"({built_up_area_sqm:,.1f} m²) of this polygon. Crop cultivation is unsuitable within "
            "the identified built-up portion of the selected area."
        )
    elif constructed_detected:
        agricultural_rem_pct = max(0.0, 100.0 - built_up_pct)
        warning_msg = (
            f"Mixed-use boundary detected: an estimated {built_up_pct:.1f}% ({built_up_area_sqm:,.1f} m²) "
            f"intersects built-up structures. Agricultural suitability exclusions apply to the constructed "
            f"portion; remaining ~{agricultural_rem_pct:.1f}% should be verified separately."
        )

    resolution_m = chosen.get("spatial_resolution_m")
    resolution_warning = None
    if resolution_m and area_sqm < (resolution_m * resolution_m * 4):
        resolution_warning = (
            f"Selected parcel ({area_sqm:.0f} m²) is small relative to dataset spatial resolution "
            f"({resolution_m:.0f}m); classification percentages carry elevated boundary uncertainty."
        )

    return {
        "status": "completed",
        "is_demonstration": is_demo,
        "categories": categories,
        "constructed_area_detected": constructed_detected,
        "built_up_percentage": round(built_up_pct, 2),
        "built_up_area_sqm": round(built_up_area_sqm, 2),
        "constructed_warning_message": warning_msg,
        "resolution_warning": resolution_warning,
        "source_dataset": chosen.get("source_dataset"),
        "dataset_date": chosen.get("dataset_date"),
        "spatial_resolution_m": resolution_m,
        "valid_coverage_pct": chosen.get("valid_coverage_pct", 0.0),
        "unknown_coverage_pct": chosen.get("unknown_coverage_pct", 0.0),
        "uncertainty_note": chosen.get("uncertainty_note"),
    }
