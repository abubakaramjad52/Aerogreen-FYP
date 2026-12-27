"""Owner-only journal. Civil dates include the device's UTC offset at submission."""

import base64
import binascii
from datetime import date, datetime, timedelta, timezone
from io import BytesIO
from typing import Literal
from uuid import UUID, uuid4
from fastapi import APIRouter, HTTPException, Response, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict, Field
from PIL import Image, ImageOps
from app.models.auth import User
from app.routers.gardens import gardener, connection, owned
from app.routers.bed_planner import rules, current

router = APIRouter(prefix="/gardens", tags=["Growth journal"])


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    offset: int = Field(strict=True, ge=-720, le=840)

    def today(self):
        return (datetime.now(timezone.utc) + timedelta(minutes=self.offset)).date()


class Plant(Body):
    crop: str = Field(min_length=1, max_length=60)
    variety: str = Field(default="", max_length=80)
    start_day: date
    start_kind: Literal["seed", "transplant"]
    min_days: int | None = Field(default=None, strict=True, ge=1, le=1095)
    max_days: int | None = Field(default=None, strict=True, ge=1, le=1095)
    version: int = Field(default=0, strict=True, ge=0)


class Entry(Body):
    version: int = Field(strict=True, ge=1)
    observed: date
    stage: Literal["sprout", "leaf", "flower", "fruit", "picking", "other"]
    height: float | None = Field(default=None, ge=0, le=10000, allow_inf_nan=False)
    note: str = Field(default="", max_length=600)
    photo: str | None = Field(default=None, max_length=2800000)
    clear: bool = False


class Finish(Body):
    version: int = Field(strict=True, ge=1)
    finish: bool


def jpeg(value):
    if not value:
        return None
    try:
        raw = base64.b64decode(value, validate=True)
        if len(raw) > 2_000_000:
            raise ValueError()
        with Image.open(BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as img:
            if img.width * img.height > 12_000_000:
                raise ValueError()
            img.thumbnail((900, 900))
            rgb = ImageOps.exif_transpose(img).convert("RGB")
            out = BytesIO()
            rgb.save(out, "JPEG", quality=80)
            return out.getvalue()
    except (
        ValueError,
        OSError,
        binascii.Error,
        Image.DecompressionBombError,
        SyntaxError,
        TypeError,
    ) as err:
        raise HTTPException(422, "Use a smaller JPEG, PNG or WebP photo.") from err


def check(db, uid, pid, user, version=None):
    owned(db, user, uid, version is not None)
    row = (
        db.execute(
            text("SELECT * FROM garden_plantings WHERE id=:pid AND garden_id=:uid"),
            dict(pid=pid, uid=uid),
        )
        .mappings()
        .first()
    )
    if not row:
        raise HTTPException(404, "Planting not found.")
    if version is not None and version != row["version"]:
        raise HTTPException(409, "Journal changed. Reopen it before editing.")
    return row


def dates(row):
    d = dict(row)
    for target, key in [("earliest", "min_days"), ("latest", "max_days")]:
        d[target] = row["start_day"] + timedelta(days=row[key]) if row[key] else None
    return d


@router.get("/growth/reminders")
def digest(user: User = gardener, db: Session = connection):
    rows = db.execute(
        text("""SELECT p.start_day,p.min_days,p.max_days, a.forecast,
        (SELECT CASE WHEN w.watered THEN w.local_day END FROM garden_water_checks w WHERE w.garden_id=p.garden_id AND w.crop=p.crop
        AND w.local_day>=p.start_day ORDER BY w.local_day DESC, w.updated_at DESC LIMIT 1) AS watered,
        (SELECT max(observed) FROM garden_growth_entries WHERE planting_id=p.id) AS last_day
        FROM garden_plantings p JOIN gardens g ON g.id=p.garden_id
        LEFT JOIN garden_layouts l ON l.garden_id=g.id
        LEFT JOIN garden_advisories a ON a.garden_id=g.id AND a.crop=p.crop AND a.layout_id=l.revision
        WHERE g.owner_id=:owner AND p.finished IS NULL"""),
        dict(owner=user.id),
    ).mappings()
    return [
        dict(
            watered=r["watered"],
            alerts=r["forecast"] or {},
            next_check=(r["last_day"] or r["start_day"]) + timedelta(days=7),
            earliest=dates(r)["earliest"],
            latest=dates(r)["latest"],
        )
        for r in rows
    ]


@router.get("/{uid}/growth")
def journal(uid: UUID, user: User = gardener, db: Session = connection):
    g = owned(db, user, uid)
    layout = current(db, uid)
    catalog = rules(db)
    rows = db.execute(
        text(
            """SELECT p.*,x.stage,x.height,x.observed FROM garden_plantings p
        LEFT JOIN LATERAL (SELECT stage,height,observed FROM garden_growth_entries
        WHERE planting_id=p.id ORDER BY observed DESC LIMIT 1) x ON true
        WHERE garden_id=:uid ORDER BY p.finished NULLS FIRST,p.start_day DESC,p.created_at DESC"""
        ),
        dict(uid=uid),
    ).mappings()
    return dict(
        name=g.name,
        items=[dates(r) for r in rows],
        crops={k: v["name"] for k, v in catalog.items()},
        in_layout=(
            [x["code"] for x in layout["result"]["zones"]]
            if layout and layout["spec"]["garden_version"] == g.version
            else []
        ),
    )


@router.post("/{uid}/growth")
def store(
    uid: UUID,
    body: Plant,
    pid: UUID | None = None,
    user: User = gardener,
    db: Session = connection,
):
    if body.start_day > body.today() or body.start_day.year < 1900:
        raise HTTPException(422, "Choose a valid planting date up to today.")
    if (body.min_days is None) != (body.max_days is None) or (
        body.min_days and body.min_days > body.max_days
    ):
        raise HTTPException(
            422, "Enter both maturity limits in order or leave both blank."
        )
    if "\x00" in body.variety:
        raise HTTPException(422, "Invalid variety.")
    args = dict(body.model_dump(), uid=uid, pid=pid or uuid4())
    if pid:
        old = check(db, uid, pid, user, body.version)
        if old["finished"] or old["crop"] != body.crop:
            raise HTTPException(409, "Reopen the original planting before editing.")
        first = db.scalar(
            text(
                "SELECT min(observed) FROM garden_growth_entries WHERE planting_id=:pid"
            ),
            args,
        )
        if first and first < body.start_day:
            raise HTTPException(422, "Planting must be on or before the first entry.")
        db.execute(
            text(
                """UPDATE garden_plantings SET start_day=:start_day,start_kind=:start_kind,
            variety=:variety,min_days=:min_days,max_days=:max_days,version=version+1 WHERE id=:pid"""
            ),
            args,
        )
    else:
        owned(db, user, uid, True)
        if body.crop not in rules(db):
            raise HTTPException(422, "Choose a supported crop.")
        db.execute(
            text(
                """INSERT INTO garden_plantings(id,garden_id,crop,variety,start_day,start_kind,min_days,max_days)
            VALUES(:pid,:uid,:crop,:variety,:start_day,:start_kind,:min_days,:max_days)"""
            ),
            args,
        )
    db.commit()
    return dict(id=args["pid"])


@router.get("/{uid}/growth/{pid}")
def details(
    uid: UUID,
    pid: UUID,
    skip: int = Query(0, ge=0),
    user: User = gardener,
    db: Session = connection,
):
    plant = check(db, uid, pid, user)
    rows = (
        db.execute(
            text(
                """SELECT id,observed,stage,height,note,photo IS NOT NULL AS has_photo
        FROM garden_growth_entries WHERE planting_id=:pid ORDER BY observed DESC LIMIT 16 OFFSET :skip"""
            ),
            dict(pid=pid, skip=skip),
        )
        .mappings()
        .all()
    )
    return dict(
        plant=dates(plant), entries=[dict(x) for x in rows[:15]], more=len(rows) > 15
    )


@router.put("/{uid}/growth/{pid}")
def finish(
    uid: UUID, pid: UUID, body: Finish, user: User = gardener, db: Session = connection
):
    p = check(db, uid, pid, user, body.version)
    last = db.scalar(
        text("SELECT max(observed) FROM garden_growth_entries WHERE planting_id=:pid"),
        dict(pid=pid),
    )
    if body.finish and (last or p["start_day"]) > body.today():
        raise HTTPException(422, "Check the device date.")
    db.execute(
        text(
            "UPDATE garden_plantings SET finished=:day,version=version+1 WHERE id=:pid"
        ),
        dict(day=body.today() if body.finish else None, pid=pid),
    )
    db.commit()
    return dict(ok=True)


@router.delete("/{uid}/growth/{pid}")
def remove(
    uid: UUID,
    pid: UUID,
    version: int = Query(ge=1),
    eid: UUID | None = None,
    user: User = gardener,
    db: Session = connection,
):
    check(db, uid, pid, user, version)
    if eid:
        result = db.execute(
            text(
                "DELETE FROM garden_growth_entries WHERE id=:eid AND planting_id=:pid RETURNING id"
            ),
            dict(eid=eid, pid=pid),
        )
        if result.scalar() is None:
            raise HTTPException(404, "Entry not found.")
        db.execute(
            text("UPDATE garden_plantings SET version=version+1 WHERE id=:pid"),
            dict(pid=pid),
        )
    else:
        db.execute(text("DELETE FROM garden_plantings WHERE id=:pid"), dict(pid=pid))
    db.commit()
    return dict(ok=True)


@router.post("/{uid}/growth/{pid}/entries")
def entry(
    uid: UUID,
    pid: UUID,
    body: Entry,
    eid: UUID | None = None,
    user: User = gardener,
    db: Session = connection,
):
    p = check(db, uid, pid, user, body.version)
    if p["finished"]:
        raise HTTPException(409, "Reopen this planting to add entries.")
    if not p["start_day"] <= body.observed <= body.today():
        raise HTTPException(422, "Observation must be between planting and today.")
    if "\x00" in body.note:
        raise HTTPException(422, "Invalid note.")
    payload = dict(
        pid=pid,
        eid=eid or uuid4(),
        observed=body.observed,
        stage=body.stage,
        height=body.height,
        note=body.note,
    )
    if db.scalar(
        text(
            "SELECT id FROM garden_growth_entries WHERE planting_id=:pid AND observed=:observed AND id<>:eid"
        ),
        payload,
    ):
        raise HTTPException(409, "An entry exists for this date. Edit it instead.")
    payload["photo"] = jpeg(body.photo)
    if eid:
        photo_sql = ",photo=:photo" if body.clear or body.photo else ""
        changed = db.scalar(
            text(
                "UPDATE garden_growth_entries SET observed=:observed,stage=:stage,height=:height,note=:note"
                + photo_sql
                + " WHERE id=:eid AND planting_id=:pid RETURNING id"
            ),
            payload,
        )
        if not changed:
            raise HTTPException(404, "Entry not found.")
    else:
        db.execute(
            text(
                """INSERT INTO garden_growth_entries(id,planting_id,observed,stage,height,note,photo)
           VALUES(:eid,:pid,:observed,:stage,:height,:note,:photo)"""
            ),
            payload,
        )
    db.execute(
        text("UPDATE garden_plantings SET version=version+1 WHERE id=:pid"),
        dict(pid=pid),
    )
    db.commit()
    return dict(id=payload["eid"])


@router.get("/{uid}/growth/{pid}/photo/{eid}")
def photo(
    uid: UUID, pid: UUID, eid: UUID, user: User = gardener, db: Session = connection
):
    check(db, uid, pid, user)
    raw = db.scalar(
        text(
            "SELECT photo FROM garden_growth_entries WHERE planting_id=:pid AND id=:eid"
        ),
        dict(pid=pid, eid=eid),
    )
    if not raw:
        raise HTTPException(404, "Photo unavailable.")
    return {"jpeg": base64.b64encode(raw).decode("ascii")}
