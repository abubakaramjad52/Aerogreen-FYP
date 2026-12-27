"""Short horizon screening, not a planting calendar or success probability."""

from decimal import Decimal as D


def assess(g, week, rules):
    side = min(D(g["length"]), D(g["width"])) * (
        D("30.48") if g["unit"] == "ft" else D(100)
    )
    results = []
    for rule in rules:
        r = dict(rule)
        days = sum(
            r["low_f"] <= D(str(h)) * 9 / 5 + 32 <= r["high_f"] for h in week["highs"]
        )
        spacing = D(r["spacing_inches"]) * D("2.54")
        issues = []
        checks = []
        if D(g["sunlight"]) < r["min_sun"]:
            issues.append("Too little direct sunlight.")
        if min(week["lows"]) <= 0:
            issues.append("Freezing temperatures forecast. Wait or protect plants.")
        elif r["season"] == "warm" and min(week["lows"]) < 10:
            checks.append("Cool nights below 10°C. Delay tender transplants.")
        if days < 5:
            issues.append("Fewer than five daily highs in the preferred band.")
        elif days < 7:
            checks.append("Some days fall outside the preferred band.")
        if g["method"] == "bed":
            if side < spacing:
                issues.append("Short side below our single bed spacing allowance.")
        else:
            checks.append("Check pot depth, volume and mature spread separately.")
        if g["water"] == "low":
            checks.append("Confirm a reliable water supply before planting.")
        status = "wait" if issues else ("check" if checks else "match")
        results.append(
            dict(
                r,
                priority=int(
                    g.get("experience") == "beginner"
                    and r.get("code") in ("radish", "lettuce", "bean")
                )
                + int(
                    g.get("preference") == "fruits"
                    and r.get("code")
                    in ("tomato", "cucumber", "pepper", "eggplant", "squash")
                ),
                days=days,
                spacing_cm=str(spacing),
                status=status,
                reasons=issues + checks,
            )
        )
    return sorted(
        results,
        key=lambda r: (
            ["match", "check", "wait"].index(r["status"]),
            -r["days"],
            -r["priority"],
            r["name"],
        ),
    )
