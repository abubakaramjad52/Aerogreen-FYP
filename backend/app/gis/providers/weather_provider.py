"""Open-Meteo live weather provider (free, CC-BY-4.0, no API key required)."""
from datetime import datetime, timezone
from typing import Any

import httpx

from app.core.config import get_settings

WMO_WEATHER_CODES: dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


async def fetch_current_weather(latitude: float, longitude: float, location_name: str | None = None) -> dict[str, Any]:
    settings = get_settings()
    if not settings.external_providers_enabled:
        return {
            "available": False,
            "source": "Open-Meteo Forecast API (disabled by configuration)",
            "message": "External weather provider is disabled in server configuration.",
            "latitude": latitude,
            "longitude": longitude,
            "location_name": location_name,
        }

    params = {
        "latitude": round(latitude, 5),
        "longitude": round(longitude, 5),
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
        "hourly": "precipitation_probability",
        "forecast_days": 1,
        "timezone": "auto",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.get(settings.open_meteo_weather_url, params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        return {
            "available": False,
            "source": "Open-Meteo Forecast API",
            "message": f"Weather service temporarily unreachable: {type(exc).__name__}",
            "latitude": latitude,
            "longitude": longitude,
            "location_name": location_name,
        }

    current = data.get("current") or {}
    hourly_probs = (data.get("hourly") or {}).get("precipitation_probability") or []
    rain_prob = hourly_probs[0] if hourly_probs else None
    code = current.get("weather_code")

    return {
        "available": True,
        "source": "Open-Meteo Forecast API (CC-BY-4.0)",
        "latitude": latitude,
        "longitude": longitude,
        "location_name": location_name or f"{latitude:.3f}, {longitude:.3f}",
        "temperature_c": current.get("temperature_2m"),
        "apparent_temperature_c": current.get("apparent_temperature"),
        "humidity_pct": current.get("relative_humidity_2m"),
        "wind_speed_kmh": current.get("wind_speed_10m"),
        "precipitation_mm": current.get("precipitation"),
        "rain_probability_pct": rain_prob,
        "weather_code": code,
        "condition": WMO_WEATHER_CODES.get(code, "Observed weather") if code is not None else "Unavailable",
        "observed_at": current.get("time") or datetime.now(timezone.utc).isoformat(),
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }


async def fetch_weather_forecast(
    latitude: float,
    longitude: float,
    days: int = 7,
    location_name: str | None = None,
) -> dict[str, Any]:
    settings = get_settings()
    days = max(1, min(days, 14))
    if not settings.external_providers_enabled:
        return {
            "available": False,
            "source": "Open-Meteo Forecast API (disabled by configuration)",
            "message": "External weather provider is disabled in server configuration.",
            "daily": [],
        }

    params = {
        "latitude": round(latitude, 5),
        "longitude": round(longitude, 5),
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,precipitation",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max",
        "forecast_days": days,
        "timezone": "auto",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.external_http_timeout_seconds) as client:
            resp = await client.get(settings.open_meteo_weather_url, params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        return {
            "available": False,
            "source": "Open-Meteo Forecast API",
            "message": f"Forecast service temporarily unreachable: {type(exc).__name__}",
            "daily": [],
        }

    daily_raw = data.get("daily") or {}
    dates = daily_raw.get("time") or []
    daily = []
    for i, day_str in enumerate(dates):
        wcode = (daily_raw.get("weather_code") or [None])[i]
        daily.append(
            {
                "date": day_str,
                "weather_code": wcode,
                "condition": WMO_WEATHER_CODES.get(wcode, "Forecast") if wcode is not None else "Unavailable",
                "temp_max_c": (daily_raw.get("temperature_2m_max") or [None])[i],
                "temp_min_c": (daily_raw.get("temperature_2m_min") or [None])[i],
                "precipitation_mm": (daily_raw.get("precipitation_sum") or [None])[i],
                "rain_probability_pct": (daily_raw.get("precipitation_probability_max") or [None])[i],
                "wind_speed_max_kmh": (daily_raw.get("wind_speed_10m_max") or [None])[i],
            }
        )

    current = data.get("current") or {}
    c_code = current.get("weather_code")

    return {
        "available": True,
        "source": "Open-Meteo Forecast API (CC-BY-4.0)",
        "latitude": latitude,
        "longitude": longitude,
        "location_name": location_name or f"{latitude:.3f}, {longitude:.3f}",
        "current": {
            "temperature_c": current.get("temperature_2m"),
            "humidity_pct": current.get("relative_humidity_2m"),
            "wind_speed_kmh": current.get("wind_speed_10m"),
            "precipitation_mm": current.get("precipitation"),
            "condition": WMO_WEATHER_CODES.get(c_code, "Observed") if c_code is not None else "Unavailable",
            "observed_at": current.get("time"),
        },
        "daily": daily,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }
