"""Open-Meteo Copernicus DEM (90m) elevation and slope estimator."""
import math
from typing import Any

import httpx

from app.core.config import get_settings
from app.gis.geometry import WGS84_GEOD


async def fetch_elevation_and_slope(
    centroid_lat: float,
    centroid_lng: float,
    bounding_box: list[float],
) -> dict[str, Any]:
    """
    Query Copernicus 90m DEM via Open-Meteo Elevation API at the centroid and
    four surrounding bounding points to estimate mean elevation and slope angle.
    """
    settings = get_settings()
    if not settings.external_providers_enabled:
        return {"available": False, "reason": "External elevation provider disabled."}

    min_lng, min_lat, max_lng, max_lat = bounding_box
    # Ensure a minimum ~90m sampling baseline so DEM grid cells are meaningfully distinct.
    delta_lat = max((max_lat - min_lat) / 2.0, 0.0009)
    delta_lng = max((max_lng - min_lng) / 2.0, 0.0009)

    sample_points = [
        (centroid_lat, centroid_lng),
        (centroid_lat + delta_lat, centroid_lng),
        (centroid_lat - delta_lat, centroid_lng),
        (centroid_lat, centroid_lng + delta_lng),
        (centroid_lat, centroid_lng - delta_lng),
    ]

    lat_param = ",".join(f"{p[0]:.5f}" for p in sample_points)
    lng_param = ",".join(f"{p[1]:.5f}" for p in sample_points)

    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.get(
                settings.open_meteo_elevation_url,
                params={"latitude": lat_param, "longitude": lng_param},
            )
            resp.raise_for_status()
            elevations = resp.json().get("elevation") or []
    except Exception as exc:
        return {"available": False, "reason": f"Elevation provider unreachable: {type(exc).__name__}"}

    if len(elevations) < 5 or any(e is None for e in elevations[:5]):
        return {"available": False, "reason": "Incomplete DEM elevation samples returned."}

    e_center, e_north, e_south, e_east, e_west = [float(e) for e in elevations[:5]]
    _, _, dist_ns = WGS84_GEOD.inv(centroid_lng, centroid_lat - delta_lat, centroid_lng, centroid_lat + delta_lat)
    _, _, dist_ew = WGS84_GEOD.inv(centroid_lng - delta_lng, centroid_lat, centroid_lng + delta_lng, centroid_lat)

    dz_dy = (e_north - e_south) / max(dist_ns, 1.0)
    dz_dx = (e_east - e_west) / max(dist_ew, 1.0)
    slope_rad = math.atan(math.sqrt(dz_dx**2 + dz_dy**2))
    slope_deg = round(math.degrees(slope_rad), 2)
    slope_pct = round(math.tan(slope_rad) * 100.0, 2)

    return {
        "available": True,
        "elevation_m": round(e_center, 1),
        "slope_degrees": slope_deg,
        "slope_percent": slope_pct,
        "source": "Open-Meteo Elevation API (Copernicus DEM GLO-90)",
        "spatial_resolution_m": 90.0,
        "reference_period": "Copernicus DEM 2021",
        "limitations": (
            "90m resolution DEM captures broad terrain slope; micro-level laser-leveling "
            "or bunded field undulations are not resolved."
        ),
    }
