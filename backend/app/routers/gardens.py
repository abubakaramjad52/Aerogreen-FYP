from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from app.services import garden_weather
from app.services.plant_fit import assess
from uuid import UUID
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.dependencies.permissions import require
from app.models.auth import User
from app.models.garden import Garden
from app.schemas.garden import GardenInput, GardenEdit, areas, show, key

router = APIRouter(prefix="/gardens", tags=["My Gardens"])
gardener = require("garden")
connection = Depends(get_db)


def owned(db, user, uid, lock=False):
    stmt = select(Garden).where(Garden.id == uid, Garden.owner_id == user.id)
    row = db.scalar(stmt.with_for_update() if lock else stmt)
    if not row:
        raise HTTPException(404, "Garden not found. Refresh My Gardens.")
    return row


def profile(row):
    result = {k: getattr(row, k) for k in GardenInput.model_fields}
    for k, v in result.items():
        if isinstance(v, Decimal):
            result[k] = show(v)
    return dict(result, area=areas(row.length, row.width, row.unit))


def output(row):
    return dict(
        profile(row),
        id=row.id,
        version=row.version,
        updated_at=row.updated_at,
        created_at=row.created_at,
    )


def check_version(row, version):
    if row.version != version:
        raise HTTPException(
            409,
            "This garden changed on another screen. Reopen the latest version before continuing.",
        )


def store(db, row, body):
    for k in GardenInput.model_fields:
        setattr(row, k, getattr(body, k))
    row.name_key = key(body.name)
    db.add(row)
    try:
        db.flush()
        result = output(row)
        if row.version > 1:
            from app.services.garden_care import rebuild

            result["layout_update"] = rebuild(db, row)
        db.commit()
        return result
    except IntegrityError as e:
        db.rollback()
        if (
            getattr(getattr(e.orig, "diag", None), "constraint_name", None)
            == "uq_gardens_owner_name"
        ):
            raise HTTPException(
                409,
                "You already have a garden with this name. Check My Gardens or choose another name.",
            ) from e
        raise


@router.post("/preview")
def preview(body: GardenInput, user: User = gardener):
    return profile(body)


@router.get("")
def gardens(
    q: str = Query("", max_length=80),
    offset: int = Query(0, ge=0),
    user: User = gardener,
    db: Session = connection,
):
    stmt = select(
        Garden.id,
        Garden.name,
        Garden.space_type,
        Garden.location,
        Garden.unit,
        Garden.length,
        Garden.width,
        Garden.updated_at,
    ).where(Garden.owner_id == user.id)
    if key(q):
        stmt = stmt.where(Garden.name_key.contains(key(q), autoescape=True))
    rows = db.execute(
        stmt.order_by(Garden.updated_at.desc(), Garden.id.desc())
        .offset(offset)
        .limit(16)
    ).all()
    return dict(
        more=len(rows) > 15,
        items=[
            dict(
                id=r.id,
                name=r.name,
                space_type=r.space_type,
                location=r.location,
                unit=r.unit,
                length=show(r.length),
                width=show(r.width),
                updated_at=r.updated_at,
                area=areas(r.length, r.width, r.unit),
            )
            for r in rows[:15]
        ],
    )


@router.post("", status_code=201)
def create(body: GardenInput, user: User = gardener, db: Session = connection):
    return store(db, Garden(owner_id=user.id), body)


@router.get("/{uid}")
def detail(uid: UUID, user: User = gardener, db: Session = connection):
    return output(owned(db, user, uid))


@router.put("/{uid}")
def edit(uid: UUID, body: GardenEdit, user: User = gardener, db: Session = connection):
    row = owned(db, user, uid, True)
    check_version(row, body.version)
    row.version += 1
    return store(db, row, body)


@router.delete("/{uid}")
def delete(
    uid: UUID,
    version: int = Query(ge=1),
    user: User = gardener,
    db: Session = connection,
):
    row = owned(db, user, uid, True)
    check_version(row, version)
    db.delete(row)
    db.commit()
    return {"deleted": uid}


class Place(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


@router.post("/locate/week")
def garden_week(body: Place, user: User = gardener, db: Session = connection):
    from app.core.config import get_settings

    if not get_settings().external_providers_enabled:
        raise HTTPException(503, "Weather provider disabled in server settings.")
    db.rollback()
    return garden_weather.forecast(body.lat, body.lon)


class Room(BaseModel):
    temperature: float = Field(ge=-10, le=60, allow_inf_nan=False)
    sun: float = Field(ge=0, le=24, allow_inf_nan=False)


class Selection(BaseModel):
    room: Room | None = None
    model_config = ConfigDict(extra="forbid", strict=True)
    version: int = Field(ge=1)
    city: Place | None = None


@router.get("/{uid}/cities")
def search(
    uid: UUID,
    q: Annotated[str, Query(min_length=2, max_length=80)],
    user: User = gardener,
    db: Session = connection,
):
    owned(db, user, uid)
    db.rollback()
    if len(q.strip()) < 2:
        raise HTTPException(422, "Enter at least two letters.")
    return garden_weather.cities(q.strip())


@router.post("/{uid}/recommendations")
def recommendations(
    uid: UUID, body: Selection, user: User = gardener, db: Session = connection
):
    owner = user.id
    row = owned(db, user, uid)
    check_version(row, body.version)
    if row.space_type == "indoor" and body.room:
        from app.services.garden_care import room_matches

        rules = db.execute(
            text("SELECT * FROM garden_plant_rules WHERE enabled ORDER BY name")
        ).mappings()
        return dict(
            items=room_matches(profile(row), body.room, rules), version=row.version
        )
    if row.space_type == "indoor":
        raise HTTPException(
            422,
            "Indoor temperature and lighting are needed. Outdoor forecasts cannot describe a room.",
        )
    lat, lon = (
        (body.city.lat, body.city.lon) if body.city else (row.latitude, row.longitude)
    )
    if lat is None or lon is None:
        raise HTTPException(422, "Choose a city or add garden GPS first.")
    g = profile(row)
    # Release the connection before outbound I/O.
    db.rollback()
    week = garden_weather.forecast(lat, lon)
    if (
        db.scalar(
            select(Garden.version).where(Garden.id == uid, Garden.owner_id == owner)
        )
        != body.version
    ):
        raise HTTPException(409, "Garden changed. Reopen it for a fresh check.")
    rules = (
        db.execute(text("SELECT * FROM garden_plant_rules WHERE enabled"))
        .mappings()
        .all()
    )
    if not rules:
        raise HTTPException(503, "No reviewed plant rules are available.")
    return dict(week=week, items=assess(g, week, rules), version=body.version)
