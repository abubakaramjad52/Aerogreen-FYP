"""Public data cache only. No account IDs, garden names or diagnoses."""

from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from math import isfinite
from threading import Lock
from time import monotonic
from zoneinfo import ZoneInfo
import httpx
from fastapi import HTTPException

_cache = OrderedDict()
_guard = Lock()
_locks = [Lock() for _ in range(32)]


def fetch(url, params):
    response = httpx.get(url, params=params, timeout=httpx.Timeout(5, connect=3))
    response.raise_for_status()
    return response.json()


def cached(key, seconds, load):
    # Coalesce concurrent requests. Never cache errors or extend TTL on reads.
    with _locks[hash(key) % len(_locks)]:
        with _guard:
            entry = _cache.get(key)
            if entry and entry[0] > monotonic():
                val = entry[1]
                if (
                    key[0] not in ("weather", "watering")
                    or val["dates"][0] == today(val["zone"]).isoformat()
                ):
                    _cache.move_to_end(key)
                    return val
        try:
            value = load()
        except (
            httpx.HTTPError,
            ValueError,
            TypeError,
            KeyError,
            IndexError,
            AttributeError,
            OverflowError,
        ):
            raise HTTPException(
                503,
                "Location or forecast data unavailable. Check your connection and retry. No estimate was substituted.",
            ) from None
        with _guard:
            _cache[key] = (monotonic() + seconds, value)
            _cache.move_to_end(key)
            if len(_cache) > 256:
                _cache.popitem(last=False)
        return value


def number(x, a, b):
    if type(x) not in (int, float) or not isfinite(x) or not a <= x <= b:
        raise ValueError("Bad observation")
    return x


def cities(query):
    def load():
        data = fetch(
            "https://geocoding-api.open-meteo.com/v1/search",
            dict(name=query, count=8, language="en", format="json"),
        )
        result = []
        for item in data.get("results", [])[:8]:
            name = ", ".join(
                dict.fromkeys(
                    item[k] for k in ("name", "admin1", "country") if item.get(k)
                )
            )
            if name:
                result.append(
                    dict(
                        label=name,
                        lat=number(item["latitude"], -90, 90),
                        lon=number(item["longitude"], -180, 180),
                    )
                )
        return result

    return cached(("city", query.casefold()), 86400, load)


def today(zone):
    return datetime.now(ZoneInfo(zone)).date()


def parse(data):
    zone = data["timezone"]
    start = today(zone)
    daily = data["daily"]
    dates = [(start + timedelta(days=i)).isoformat() for i in range(7)]
    if daily["time"] != dates:
        raise ValueError("Wrong dates")

    def series(key, unit, a, b):
        if data["daily_units"][key] != unit or len(daily[key]) != 7:
            raise ValueError("Incomplete week or unexpected units")
        return [number(v, a, b) for v in daily[key]]

    highs = series("temperature_2m_max", "°C", -100, 70)
    lows = series("temperature_2m_min", "°C", -100, 70)
    if any(a > b for a, b in zip(lows, highs)):
        raise ValueError("Invalid range")
    rain = series("rain_sum", "mm", 0, 3000)
    if data["current_units"]["relative_humidity_2m"] != "%":
        raise ValueError("Unexpected humidity unit")
    return dict(
        zone=zone,
        dates=dates,
        highs=highs,
        lows=lows,
        rain=round(sum(rain), 1),
        humidity=number(data["current"]["relative_humidity_2m"], 0, 100),
        fetched_at=datetime.now(timezone.utc).isoformat(),
    )


def forecast(lat, lon):
    # Reduce coordinate precision sent to the provider, roughly 100 m in latitude.
    lat, lon = round(float(lat), 3), round(float(lon), 3)

    def load():
        return parse(
            fetch(
                "https://api.open-meteo.com/v1/forecast",
                dict(
                    latitude=lat,
                    longitude=lon,
                    timezone="auto",
                    forecast_days=7,
                    temperature_unit="celsius",
                    precipitation_unit="mm",
                    daily="temperature_2m_min,temperature_2m_max,rain_sum",
                    current="relative_humidity_2m",
                ),
            )
        )

    return cached(("weather", lat, lon), 900, load)
