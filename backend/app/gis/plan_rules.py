"""FYP prototype. Windows mirror the seed catalog, not verified local sowing dates."""
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
WINDOWS = {
    "wheat": {11,12,1,2,3,4}, "chickpea": {10,11,12,1,2,3,4},
    "mustard": {10,11,12,1,2,3}, "rice": set(range(6,12)),
    "cotton": set(range(4,12)), "sugarcane": {2,9},
    "maize": set(range(2,12)), "okra": {2,3,6,7},
    "sunflower": {1,2,3,4,5,8,9,10,11},
}
# Only the two matching entries in src/data/kitchenGardeningData.js have a light reference.
SUN_MIN = {"tomato": 6, "okra": 6}
WATER = {"low": 1, "low_to_moderate": 1.5, "moderate": 2, "moderate_to_high": 2.5, "high": 3}
EXTRA = {"water": .15, "calendar": .10, "sunlight": .05}

def apply_inputs(values, conditions):
    local = dict(values)
    if conditions.get("ph") is not None:
        local["soil_ph"] = conditions["ph"]
    if conditions.get("soil") not in (None, "Unknown"):
        local["soil_texture"] = conditions["soil"]
    return local

def plan_factors(code, req, c, supporting, limiting, missing):
    """Return normalized plan score and available weight. Unmapped rules are skipped."""
    total = weight = 0.0
    demand = WATER.get(req.water_requirement)
    if demand is not None:
        supply = {"Low": 1, "Medium": 2, "High": 3}[c["water"]]
        total += EXTRA["water"] * min(1, supply / demand)
        weight += EXTRA["water"]
        (supporting if supply >= demand else limiting).append(
            f"Reported water: {c['water']}. Crop demand: {req.water_requirement.replace('_', ' ')}.")
    else:
        missing.append("Water demand reference")
    checks = []
    if code in WINDOWS:
        fits = MONTHS.index(c["month"]) + 1 in WINDOWS[code]
        checks.append(fits)
        (supporting if fits else limiting).append(
            f"{c['month']} is {'inside' if fits else 'outside'} the catalog season window (not a verified sowing date).")
    else:
        missing.append("Regional month window unavailable; month excluded.")
    if c["season"] != "Other" and req.growing_season.startswith(("Rabi", "Kharif")) and code != "onion":
        fits = req.growing_season.startswith(c["season"])
        checks.append(fits)
        (supporting if fits else limiting).append(f"Selected {c['season']}; catalog: {req.growing_season}.")
    else:
        missing.append("No single comparable Rabi/Kharif season; season label excluded.")
    if checks:
        total += EXTRA["calendar"] * sum(checks) / len(checks)
        weight += EXTRA["calendar"]
    if code in SUN_MIN:
        minimum = SUN_MIN[code]
        total += EXTRA["sunlight"] * min(1, c["hours"] / minimum)
        weight += EXTRA["sunlight"]
        (supporting if c["hours"] >= minimum else limiting).append(
            f"Reported direct sun: {c['hours']:g} h/day. Garden guide minimum: {minimum} h (prototype).")
    else:
        missing.append("No light threshold in local guide; sunlight excluded.")
    return total * 100, weight
