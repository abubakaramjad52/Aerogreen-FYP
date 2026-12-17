"""Environmental & soil analysis orchestrator with strict data-source provenance."""
import asyncio
from typing import Any

from app.gis.providers.elevation_provider import fetch_elevation_and_slope
from app.gis.providers.land_cover_provider import match_demo_reference_zone
from app.gis.providers.soil_provider import fetch_soilgrids_properties
from app.gis.providers.weather_provider import fetch_current_weather


async def collect_environmental_observations(
    metrics: dict[str, Any],
    allow_demo_fallback: bool = True,
) -> dict[str, Any]:
    """
    Fetch modelled soil (ISRIC SoilGrids), DEM elevation/slope (Copernicus DEM 90m),
    and current weather (Open-Meteo) concurrently. Every observation records its exact
    source, type (modelled vs observed vs unavailable), unit, depth, and limitations.
    """
    centroid = metrics["centroid"]
    lat = centroid["latitude"]
    lng = centroid["longitude"]
    bbox = metrics["bounding_box"]

    soil_res, elev_res, weather_res = await asyncio.gather(
        fetch_soilgrids_properties(lat, lng),
        fetch_elevation_and_slope(lat, lng, bbox),
        fetch_current_weather(lat, lng),
    )

    demo_zone = match_demo_reference_zone(lat, lng) if allow_demo_fallback else None
    used_demo = False
    observations: list[dict[str, Any]] = []
    summary_values: dict[str, Any] = {}

    # 1. Soil properties (ISRIC SoilGrids v2.0 modelled 250m grid)
    if soil_res.get("available"):
        soil_data = soil_res
        soil_source = soil_res["source"]
        soil_period = soil_res["reference_period"]
        soil_limit = soil_res["limitations"]
        depth = soil_res["depth_interval"]
    elif demo_zone is not None:
        used_demo = True
        ref = demo_zone["soil_reference"]
        soil_data = ref
        soil_source = ref["source"]
        soil_period = "2020 Reference Sample (Demonstration)"
        soil_limit = (
            "DEMONSTRATION SAMPLE: Live ISRIC SoilGrids v2.0 API was unavailable. "
            "Modelled soil estimates are not equivalent to laboratory soil testing."
        )
        depth = "0-5cm"
    else:
        soil_data = None
        soil_source = "ISRIC SoilGrids v2.0"
        soil_period = None
        soil_limit = soil_res.get("reason", "Soil data unavailable for this coordinate.")
        depth = "0-5cm"

    if soil_data is not None:
        for key, label, unit in [
            ("soil_ph", "Soil pH (H2O)", "pH"),
            ("sand_pct", "Sand Content", "%"),
            ("clay_pct", "Clay Content", "%"),
            ("silt_pct", "Silt Content", "%"),
            ("soc_g_kg", "Soil Organic Carbon", "g/kg"),
        ]:
            val = soil_data.get(key)
            summary_values[key] = val
            observations.append(
                {
                    "parameter_key": key,
                    "label": label,
                    "value_numeric": val,
                    "value_text": None,
                    "unit": unit,
                    "depth_interval": depth,
                    "observation_type": "modelled_estimate" if val is not None else "unavailable",
                    "source_name": soil_source,
                    "reference_period": soil_period,
                    "limitations": soil_limit,
                    "is_available": val is not None,
                }
            )
        texture = soil_data.get("soil_texture")
        summary_values["soil_texture"] = texture
        observations.append(
            {
                "parameter_key": "soil_texture",
                "label": "Estimated Soil Texture (USDA)",
                "value_numeric": None,
                "value_text": texture,
                "unit": None,
                "depth_interval": depth,
                "observation_type": "modelled_estimate" if texture else "unavailable",
                "source_name": soil_source,
                "reference_period": soil_period,
                "limitations": soil_limit,
                "is_available": texture is not None,
            }
        )
    else:
        for key, label, unit in [
            ("soil_ph", "Soil pH (H2O)", "pH"),
            ("soil_texture", "Soil Texture", None),
            ("sand_pct", "Sand Content", "%"),
            ("clay_pct", "Clay Content", "%"),
            ("silt_pct", "Silt Content", "%"),
            ("soc_g_kg", "Soil Organic Carbon", "g/kg"),
        ]:
            observations.append(
                {
                    "parameter_key": key,
                    "label": label,
                    "value_numeric": None,
                    "value_text": "Unavailable",
                    "unit": unit,
                    "depth_interval": depth,
                    "observation_type": "unavailable",
                    "source_name": soil_source,
                    "reference_period": None,
                    "limitations": soil_limit,
                    "is_available": False,
                }
            )

    # 2. Elevation & Slope (Copernicus DEM GLO-90)
    if elev_res.get("available"):
        elev_m = elev_res["elevation_m"]
        slope_deg = elev_res["slope_degrees"]
        elev_source = elev_res["source"]
        elev_period = elev_res["reference_period"]
        elev_limit = elev_res["limitations"]
        elev_type = "satellite_derived"
    elif demo_zone is not None:
        used_demo = True
        elev_m = demo_zone["soil_reference"]["elevation_m"]
        slope_deg = demo_zone["soil_reference"]["slope_degrees"]
        elev_source = demo_zone["soil_reference"]["source"]
        elev_period = "Copernicus DEM Reference Sample (Demonstration)"
        elev_limit = "DEMONSTRATION SAMPLE: Live Open-Meteo DEM service was unreachable."
        elev_type = "satellite_derived"
    else:
        elev_m = None
        slope_deg = None
        elev_source = "Open-Meteo Copernicus DEM"
        elev_period = None
        elev_limit = elev_res.get("reason", "Elevation data unavailable.")
        elev_type = "unavailable"

    summary_values["elevation_m"] = elev_m
    summary_values["slope_degrees"] = slope_deg
    observations.extend(
        [
            {
                "parameter_key": "elevation_m",
                "label": "Elevation (ASL)",
                "value_numeric": elev_m,
                "value_text": None if elev_m is not None else "Unavailable",
                "unit": "m",
                "depth_interval": "Surface",
                "observation_type": elev_type,
                "source_name": elev_source,
                "reference_period": elev_period,
                "limitations": elev_limit,
                "is_available": elev_m is not None,
            },
            {
                "parameter_key": "slope_degrees",
                "label": "Estimated Terrain Slope",
                "value_numeric": slope_deg,
                "value_text": None if slope_deg is not None else "Unavailable",
                "unit": "deg",
                "depth_interval": "Surface",
                "observation_type": elev_type,
                "source_name": elev_source,
                "reference_period": elev_period,
                "limitations": elev_limit,
                "is_available": slope_deg is not None,
            },
        ]
    )

    # 3. Current Weather (Open-Meteo)
    if weather_res.get("available"):
        temp_c = weather_res.get("temperature_c")
        precip_mm = weather_res.get("precipitation_mm")
        summary_values["temperature_c"] = temp_c
        summary_values["precipitation_mm"] = precip_mm
        observations.extend(
            [
                {
                    "parameter_key": "temperature_c",
                    "label": "Current Air Temperature",
                    "value_numeric": temp_c,
                    "value_text": None,
                    "unit": "°C",
                    "depth_interval": "2m",
                    "observation_type": "weather_observation",
                    "source_name": weather_res["source"],
                    "reference_period": weather_res.get("observed_at"),
                    "limitations": "Instantaneous weather observation; seasonal climate averages require multi-year records.",
                    "is_available": temp_c is not None,
                },
                {
                    "parameter_key": "precipitation_mm",
                    "label": "Recent Precipitation",
                    "value_numeric": precip_mm,
                    "value_text": None,
                    "unit": "mm",
                    "depth_interval": "Surface",
                    "observation_type": "weather_observation",
                    "source_name": weather_res["source"],
                    "reference_period": weather_res.get("observed_at"),
                    "limitations": "Current precipitation does not represent annual rainfall or canal irrigation availability.",
                    "is_available": precip_mm is not None,
                },
            ]
        )
    elif demo_zone is not None:
        used_demo = True
        temp_c = demo_zone["soil_reference"]["temp_c"]
        summary_values["temperature_c"] = temp_c
        observations.append(
            {
                "parameter_key": "temperature_c",
                "label": "Reference Temperature",
                "value_numeric": temp_c,
                "value_text": None,
                "unit": "°C",
                "depth_interval": "2m",
                "observation_type": "weather_observation",
                "source_name": demo_zone["soil_reference"]["source"],
                "reference_period": "Seasonal Reference Sample (Demonstration)",
                "limitations": "DEMONSTRATION SAMPLE: Live weather API was unavailable.",
                "is_available": True,
            }
        )
    else:
        observations.append(
            {
                "parameter_key": "temperature_c",
                "label": "Current Air Temperature",
                "value_numeric": None,
                "value_text": "Unavailable",
                "unit": "°C",
                "depth_interval": "2m",
                "observation_type": "unavailable",
                "source_name": "Open-Meteo Forecast API",
                "reference_period": None,
                "limitations": weather_res.get("message", "Weather service unavailable."),
                "is_available": False,
            }
        )

    # Explicitly record drainage and irrigation/water availability as unverified rather than inventing values.
    observations.extend(
        [
            {
                "parameter_key": "drainage_conditions",
                "label": "Field Drainage Conditions",
                "value_numeric": None,
                "value_text": "Not Verified (Requires Field Survey)",
                "unit": None,
                "depth_interval": None,
                "observation_type": "unavailable",
                "source_name": "Field Verification Required",
                "reference_period": None,
                "limitations": "Drainage cannot be inferred solely from satellite or modelled grids without field verification.",
                "is_available": False,
            },
            {
                "parameter_key": "water_availability",
                "label": "Irrigation & Water Availability",
                "value_numeric": None,
                "value_text": "Not Verified (Canal/Tubewell Unconfirmed)",
                "unit": None,
                "depth_interval": None,
                "observation_type": "unavailable",
                "source_name": "Farmer Input / Irrigation Records Required",
                "reference_period": None,
                "limitations": "Canal allocation, tubewell water quality, and groundwater depth require farmer confirmation.",
                "is_available": False,
            },
        ]
    )

    available_count = sum(1 for o in observations if o["is_available"])
    return {
        "status": "completed" if available_count > 0 else "unavailable",
        "is_demonstration": used_demo,
        "observations": observations,
        "summary_values": summary_values,
    }
