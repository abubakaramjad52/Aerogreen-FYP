"""ISRIC SoilGrids v2.0 modelled soil properties provider (250m global grid)."""
from typing import Any

import httpx

from app.core.config import get_settings


def classify_usda_soil_texture(sand_pct: float, silt_pct: float, clay_pct: float) -> str:
    """Standard USDA soil texture triangle classification from sand/silt/clay percentages."""
    if clay_pct >= 40:
        if silt_pct >= 40:
            return "Silty Clay"
        if sand_pct >= 45:
            return "Sandy Clay"
        return "Clay"
    if clay_pct >= 27:
        if sand_pct < 20:
            return "Silty Clay Loam"
        if sand_pct >= 45:
            return "Sandy Clay Loam"
        return "Clay Loam"
    if clay_pct >= 20 and silt_pct < 28 and sand_pct >= 45:
        return "Sandy Clay Loam"
    if silt_pct >= 80 and clay_pct < 12:
        return "Silt"
    if silt_pct >= 50 and (12 <= clay_pct < 27 or (clay_pct < 12 and silt_pct < 80)):
        return "Silt Loam"
    if sand_pct >= 85 and (silt_pct + 1.5 * clay_pct) < 15:
        return "Sand"
    if sand_pct >= 70 and (silt_pct + 2 * clay_pct) < 30:
        return "Loamy Sand"
    if (clay_pct < 20 and sand_pct >= 52) or (clay_pct < 7 and silt_pct < 50 and sand_pct >= 43):
        return "Sandy Loam"
    return "Loam"


async def fetch_soilgrids_properties(latitude: float, longitude: float) -> dict[str, Any]:
    """
    Query ISRIC SoilGrids v2.0 REST API at 0-5cm depth for pH, sand, silt, clay, and SOC.
    Returned values are explicitly marked as 250m modelled estimates, never lab measurements.
    """
    settings = get_settings()
    if not settings.external_providers_enabled:
        return {"available": False, "reason": "External SoilGrids provider disabled."}

    params = [
        ("lon", f"{longitude:.5f}"),
        ("lat", f"{latitude:.5f}"),
        ("property", "phh2o"),
        ("property", "sand"),
        ("property", "clay"),
        ("property", "silt"),
        ("property", "soc"),
        ("depth", "0-5cm"),
        ("value", "mean"),
    ]

    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.get(settings.soilgrids_api_url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        return {"available": False, "reason": f"ISRIC SoilGrids v2.0 temporarily unreachable: {type(exc).__name__}"}

    layers = (payload.get("properties") or {}).get("layers") or []
    raw_values: dict[str, float | None] = {}
    for layer in layers:
        name = layer.get("name")
        depths = layer.get("depths") or []
        if not depths:
            continue
        mean_val = (depths[0].get("values") or {}).get("mean")
        raw_values[name] = float(mean_val) if mean_val is not None else None

    if not any(v is not None for v in raw_values.values()):
        return {
            "available": False,
            "reason": "SoilGrids returned no modelled soil data for this coordinate (possible urban/water mask).",
        }

    # SoilGrids conversion factors: phh2o in pH*10, sand/clay/silt in g/kg (/10 = %), soc in dg/kg (/10 = g/kg).
    ph = round(raw_values["phh2o"] / 10.0, 2) if raw_values.get("phh2o") is not None else None
    sand_pct = round(raw_values["sand"] / 10.0, 1) if raw_values.get("sand") is not None else None
    clay_pct = round(raw_values["clay"] / 10.0, 1) if raw_values.get("clay") is not None else None
    silt_pct = round(raw_values["silt"] / 10.0, 1) if raw_values.get("silt") is not None else None
    soc_g_kg = round(raw_values["soc"] / 10.0, 2) if raw_values.get("soc") is not None else None

    texture = None
    if sand_pct is not None and silt_pct is not None and clay_pct is not None:
        texture = classify_usda_soil_texture(sand_pct, silt_pct, clay_pct)

    return {
        "available": True,
        "depth_interval": "0-5cm",
        "soil_ph": ph,
        "sand_pct": sand_pct,
        "clay_pct": clay_pct,
        "silt_pct": silt_pct,
        "soil_texture": texture,
        "soc_g_kg": soc_g_kg,
        "source": "ISRIC SoilGrids v2.0 (250m Modelled Global Soil Grid)",
        "reference_period": "SoilGrids v2.0 (2020 release)",
        "spatial_resolution_m": 250.0,
        "limitations": (
            "Modelled global soil estimate at 250m grid resolution; NOT equivalent to "
            "laboratory soil testing. Local salinity, compaction, and fertilizer history require lab testing."
        ),
    }
