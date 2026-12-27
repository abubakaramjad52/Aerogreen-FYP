"""Advisory checks only. CSU planting guide Table 1 and FAO 56 Table 12."""

from datetime import datetime, timezone, timedelta
from decimal import Decimal
from sqlalchemy import text
from fastapi import HTTPException
from app.services.bed_plan import Spec, plan
import json
from uuid import uuid4


def rebuild(db, g):
    from app.routers.bed_planner import current, rules

    old = current(db, g.id)
    if not old:
        return None
    spec = Spec.model_validate({**old["spec"], "garden_version": g.version})
    try:
        result = plan(g, spec, rules(db))
    except HTTPException as e:
        return str(e.detail)
    if not all(z["count"] for z in result["zones"]):
        return "A crop no longer fits. Adjust the saved layout before watering."
    db.execute(
        text("""UPDATE garden_layouts SET revision=:r, spec=CAST(:s AS jsonb),
       result=CAST(:v AS jsonb), updated_at=now() WHERE garden_id=:id"""),
        dict(
            id=g.id,
            r=uuid4(),
            s=spec.model_dump_json(exclude={"revision"}),
            v=json.dumps(result),
        ),
    )
    return "Layout recalculated. Review positions before planting."


def stages(db, uid):
    rows = db.execute(
        text(
            """SELECT p.crop, count(*) AS n, max(x.stage) AS stage, max(x.observed) AS observed
      FROM garden_plantings p LEFT JOIN LATERAL (SELECT stage,observed FROM garden_growth_entries
      WHERE planting_id=p.id ORDER BY observed DESC LIMIT 1) x ON true
      WHERE p.garden_id=:id AND p.finished IS NULL GROUP BY p.crop"""
        ),
        dict(id=uid),
    ).mappings()
    return {
        r["crop"]: dict(stage=r["stage"], observed=r["observed"])
        for r in rows
        if r["n"] == 1 and r["stage"]
    }


def indoor_week(offset):
    now = datetime.now(timezone.utc)
    start = (now + timedelta(minutes=offset)).date()
    return dict(
        dates=[(start + timedelta(days=i)).isoformat() for i in range(7)],
        fetched_at=now.isoformat(),
    )


def indoor_plan(w, stage):
    note = (
        "Check seedling mix gently twice today"
        if stage == "initial"
        else "Check moisture near roots and clear standing water"
    )
    return dict(
        kc="",
        area=None,
        days=[dict(date=d, note=note, litres=None) for d in w["dates"]],
    )


def alerts(w, stage):
    out = {}
    for day, lo, hi in zip(w["dates"][:2], w["low"], w["high"]):
        lines = []
        if lo <= 0:
            lines.append("Frost risk. Protect tender plants.")
        if hi >= 35:
            lines.append("High heat. Check shade and moisture.")
        elif hi >= 30 and stage == "initial":
            lines.append("Warm day. Recheck seedlings.")
        if lines:
            out[day] = " ".join(lines)
    return out


def room_matches(g, room, rules):
    side = min(Decimal(g["width"]), Decimal(g["length"])) * (
        Decimal("30.48") if g["unit"] == "ft" else 100
    )
    out = []
    for r in rules:
        if r["code"] not in (
            "lettuce",
            "spinach",
            "radish",
            "carrot",
            "beet",
            "turnip",
        ):
            continue
        reasons = []
        if not r["low_f"] <= room.temperature * 1.8 + 32 <= r["high_f"]:
            reasons.append("Daytime temperature outside the cool-season guide.")
        if room.sun < r["min_sun"]:
            reasons.append(
                "More direct sun needed. Lamp hours alone cannot verify light intensity."
            )
        if g["method"] == "bed" and side < Decimal(r["spacing_inches"]) * Decimal(
            "2.54"
        ):
            reasons.append("Bed is too narrow.")
        out.append(
            dict(
                name=r["name"],
                code=r["code"],
                issues=reasons,
                note=r["note"],
                sun=r["min_sun"],
            )
        )
    return sorted(out, key=lambda x: (len(x["issues"]), x["name"]))
