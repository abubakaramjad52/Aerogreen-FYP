"""Outdoor planning estimates only. Never turn forecast precipitation into measured rain."""

from datetime import timedelta, datetime, timezone
from decimal import Decimal as D, ROUND_HALF_UP
from app.services import garden_weather as weather

# FAO Irrigation & Drainage Paper 56, table 12. Hundredths, standard conditions.
# Initial / mid-season / end. Tomato end is a range. No guessed development curve.
KC = {
    "carrot": (70, 105, 95),
    "radish": (70, 90, 85),
    "beet": (50, 105, 95),
    "turnip": (50, 110, 95),
    "lettuce": (70, 100, 95),
    "spinach": (70, 100, 95),
    "eggplant": (60, 105, 90),
    "pepper": (60, 105, 90),
    "tomato": (60, 115, (70, 90)),
    "cucumber": (60, 100, 75),
    "squash": (50, 95, 75),
    "bean": (50, 105, 90),
}
STAGES = ("initial", "mid", "end")
ET = "et0_fao_evapotranspiration"
LOW = "temperature_2m_min"
HIGH = "temperature_2m_max"
RAIN = "precipitation_sum"


def decode(data):
    zone = data["timezone"]
    start = weather.today(zone)
    daily = data["daily"]
    dates = [(start + timedelta(days=i)).isoformat() for i in range(7)]
    if daily["time"] != dates:
        raise ValueError("Stale forecast")

    def values(key, unit, lo, hi):
        seq = daily[key]
        if (
            data["daily_units"][key] != unit
            or not isinstance(seq, list)
            or len(seq) != 7
        ):
            raise ValueError("Incomplete forecast")
        return [weather.number(v, lo, hi) for v in seq]

    lows = values(LOW, "°C", -100, 70)
    highs = values(HIGH, "°C", -100, 70)
    if any(a > b for a, b in zip(lows, highs)):
        raise ValueError("Bad temperatures")
    return dict(
        dates=dates,
        zone=zone,
        low=lows,
        high=highs,
        et=values(ET, "mm", 0, 40),
        precip=values(RAIN, "mm", 0, 3000),
        fetched_at=datetime.now(timezone.utc).isoformat(),
    )


def week(lat, lon):
    a, b = round(float(lat), 3), round(float(lon), 3)

    def get():
        return decode(
            weather.fetch(
                "https://api.open-meteo.com/v1/forecast",
                dict(
                    latitude=a,
                    longitude=b,
                    timezone="auto",
                    forecast_days=7,
                    temperature_unit="celsius",
                    precipitation_unit="mm",
                    daily=",".join([LOW, HIGH, ET, RAIN]),
                ),
            )
        )

    return weather.cached(("watering", a, b), 900, get)


def display(n):
    if 0 < n < D("0.01"):
        return "<0.01"
    return str(n.quantize(D("0.01"), rounding=ROUND_HALF_UP))


def estimate(zone, method, stage, weather_data):
    code = zone["code"]
    area = D(zone["step"]) ** 2 * zone["count"] / D(10**14)
    k = KC[code][STAGES.index(stage)] if stage in STAGES else None
    rates = (
        [] if k is None else [D(n) / 100 for n in (k if isinstance(k, tuple) else (k,))]
    )
    bed = method == "bed"
    days = []
    for i, date in enumerate(weather_data["dates"]):
        et = D(str(weather_data["et"][i]))
        low = weather_data["low"][i]
        high = weather_data["high"][i]
        rain = weather_data["precip"][i]
        demand = [et * r for r in rates]
        # These are check priorities, not validated irrigation thresholds.
        extra = (
            not bed or stage == "initial" or high >= 30 or (demand and demand[-1] >= 5)
        )
        if low <= 0:
            note = "Frost risk · wait for thaw"
        elif rain > 0:
            note = "Check moisture after precipitation"
        elif extra:
            note = "Check morning & late afternoon"
        else:
            note = "Morning soil check"
        days.append(
            dict(
                date=date,
                low=low,
                high=high,
                precip=rain,
                note=note,
                litres=(
                    "–".join(display(v * area) for v in demand)
                    if demand and bed and low > 0
                    else None
                ),
            )
        )
    return dict(
        days=days,
        area=display(area) if bed else None,
        kc="–".join(map(str, rates)) if bed else "",
    )
