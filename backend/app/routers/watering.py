from datetime import date
import json
from app.services.garden_care import indoor_week, indoor_plan, alerts
from typing import Literal
from uuid import UUID, uuid4
from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from app.core.config import get_settings
from app.routers.gardens import gardener, connection, owned, Place
from app.routers.bed_planner import load_data as load
from app.services.water_plan import KC, estimate, week
from app.models.auth import User

router = APIRouter(prefix="/gardens", tags=["Watering"])


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    offset: int | None = Field(default=None, ge=-720, le=840)
    layout: UUID
    crop: str = Field(min_length=1, max_length=60)
    city: Place | None = None
    stage: Literal["initial", "mid", "end", "unsure"] = "unsure"


class Check(Selection):
    day: date
    moisture: Literal["dry", "moist", "wet"]
    watered: StrictBool
    previous: UUID | None = None


def snapshot(uid, body, user, db):
    if isinstance(body, Check):
        owned(db, user, uid, True)
    data = load(uid, user, db)
    saved = data["saved"]
    if not saved or data["stale"] or saved["revision"] != body.layout:
        raise HTTPException(409, "Review and save your latest garden layout first.")
    zone = next((z for z in saved["result"]["zones"] if z["code"] == body.crop), None)
    if not zone or body.crop not in KC:
        raise HTTPException(422, "Select a supported plant from the saved layout.")
    g = data["garden"]
    if g["space_type"] == "indoor" and body.offset is not None:
        return g, zone, indoor_week(body.offset)
    if g["space_type"] == "indoor":
        raise HTTPException(
            422, "Outdoor forecasts cannot measure indoor watering needs."
        )
    lat, lon = (
        (body.city.lat, body.city.lon) if body.city else (g["latitude"], g["longitude"])
    )
    if lat is None or lon is None:
        raise HTTPException(422, "Choose a city or save garden GPS.")
    if not get_settings().external_providers_enabled:
        raise HTTPException(503, "Weather service disabled.")
    # Do not hold a pooled DB connection during the external call.
    db.rollback()
    w = week(lat, lon)
    if isinstance(body, Check):
        owned(db, user, uid, True)
    latest = load(uid, user, db)
    if (
        latest["stale"]
        or not latest["saved"]
        or latest["saved"]["revision"] != body.layout
    ):
        raise HTTPException(409, "Garden or layout changed. Reload the schedule.")
    return g, zone, w


def params(uid, body):
    return dict(id=uid, layout=body.layout, crop=body.crop)


@router.post("/{uid}/watering")
def schedule(
    uid: UUID, body: Selection, user: User = gardener, db: Session = connection
):
    g, z, w = snapshot(uid, body, user, db)
    history = (
        db.execute(
            text(
                """SELECT DISTINCT ON(local_day) local_day,stage,moisture,watered,revision,updated_at,layout_id=:layout AS current_layout
        FROM garden_water_checks WHERE garden_id=:id AND crop=:crop
        ORDER BY local_day DESC,(layout_id=:layout) DESC, updated_at DESC LIMIT 30"""
            ),
            params(uid, body),
        )
        .mappings()
        .all()
    )
    indoor = g["space_type"] == "indoor"
    forecast = {} if indoor else alerts(w, body.stage)
    if not indoor:
        db.execute(
            text(
                """INSERT INTO garden_advisories (garden_id,layout_id,crop,forecast)
           SELECT :id,:layout,:crop,CAST(:forecast AS jsonb) FROM garden_layouts
           WHERE garden_id=:id AND revision=:layout
           ON CONFLICT(garden_id,crop) DO UPDATE SET layout_id=excluded.layout_id,forecast=excluded.forecast
           WHERE (garden_advisories.layout_id,garden_advisories.forecast) IS DISTINCT FROM (excluded.layout_id,excluded.forecast)"""
            ),
            dict(**params(uid, body), forecast=json.dumps(forecast)),
        )
        db.commit()
    return dict(
        alerts=forecast,
        **(
            indoor_plan(w, body.stage)
            if indoor
            else estimate(z, g["method"], body.stage, w)
        ),
        history=[dict(r) for r in history],
        fetched_at=w["fetched_at"]
    )


@router.put("/{uid}/watering")
def record(uid: UUID, body: Check, user: User = gardener, db: Session = connection):
    _, _, w = snapshot(uid, body, user, db)
    if body.day.isoformat() != w["dates"][0]:
        raise HTTPException(409, "The local day changed. Refresh first.")
    p = dict(
        **params(uid, body),
        day=body.day,
        moisture=body.moisture,
        watered=body.watered,
        stage=body.stage,
        rev=uuid4()
    )
    existing = db.scalar(
        text("""SELECT revision FROM garden_water_checks WHERE
      garden_id=:id AND layout_id=:layout AND crop=:crop AND local_day=:day"""),
        p,
    )
    if existing != body.previous:
        raise HTTPException(409, "Another check was saved. Refresh first.")
    db.execute(
        text("""INSERT INTO garden_water_checks
       (garden_id,layout_id,crop,local_day,stage,moisture,watered,revision)
       VALUES (:id,:layout,:crop,:day,:stage,:moisture,:watered,:rev)
       ON CONFLICT (garden_id,layout_id,crop,local_day) DO UPDATE SET
       stage=excluded.stage,moisture=excluded.moisture,watered=excluded.watered,
       revision=excluded.revision,updated_at=now()"""),
        p,
    )
    db.commit()
    return dict(revision=p["rev"])


@router.get("/{uid}/watering/history")
def archive(
    uid: UUID, offset: int = 0, user: User = gardener, db: Session = connection
):
    owned(db, user, uid)
    if offset < 0 or offset > 1000000:
        raise HTTPException(422, "Invalid page.")
    records = (
        db.execute(
            text("""SELECT w.local_day,w.revision,w.moisture,w.watered,
        coalesce(r.name,w.crop) AS plant,l.revision=w.layout_id AS current_layout
        FROM garden_water_checks w LEFT JOIN garden_plant_rules r ON r.code=w.crop
        LEFT JOIN garden_layouts l ON l.garden_id=w.garden_id
        WHERE w.garden_id=:uid ORDER BY w.local_day DESC,w.updated_at DESC,w.revision
        LIMIT 16 OFFSET :skip"""),
            dict(uid=uid, skip=offset),
        )
        .mappings()
        .all()
    )
    return dict(items=[dict(r) for r in records[:15]], more=len(records) > 15)
