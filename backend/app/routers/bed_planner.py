from app.services.garden_care import stages
from uuid import UUID, uuid4
from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.routers.gardens import (
    owned,
    check_version,
    gardener,
    connection,
    Place,
    output,
)
from app.services.bed_plan import plan, Spec
from app.services.garden_city import nearest
from app.models.auth import User
import json

router = APIRouter(prefix="/gardens", tags=["Garden layout"])


def rules(db):
    rows = db.execute(
        text(
            "SELECT code,name,spacing_inches,note FROM garden_plant_rules WHERE enabled ORDER BY name"
        )
    ).mappings()
    return {r["code"]: dict(r) for r in rows}


def current(db, uid):
    return (
        db.execute(
            text(
                "SELECT revision,spec,result,updated_at FROM garden_layouts WHERE garden_id=:id"
            ),
            dict(id=uid),
        )
        .mappings()
        .first()
    )


@router.post("/locate/nearby")
def nearby(body: Place, user: User = gardener):
    return dict(place=nearest(body.lat, body.lon))


@router.get("/{uid}/layout")
def load(uid: UUID, user: User = gardener, db: Session = connection):
    return load_data(uid, user, db, True)


def load_data(uid, user, db, include_stages=False):
    g = owned(db, user, uid)
    saved = current(db, uid)
    catalog = rules(db)
    stale = False
    if saved:
        spec = Spec.model_validate(saved["spec"])
        try:
            stale = (
                g.version != spec.garden_version
                or plan(g, spec, catalog) != saved["result"]
            )
        except HTTPException:
            stale = True
    return dict(
        journal=stages(db, uid) if include_stages else {},
        garden=output(g),
        catalog=list(catalog.values()),
        saved=dict(saved) if saved else None,
        stale=stale,
    )


def prepare(db, user, uid, body, lock):
    g = owned(db, user, uid, lock)
    check_version(g, body.garden_version)
    old = current(db, uid)
    if (old["revision"] if old else None) != body.revision:
        raise HTTPException(409, "This layout changed. Reload before continuing.")
    return plan(g, body, rules(db))


@router.post("/{uid}/layout/preview")
def preview(uid: UUID, body: Spec, user: User = gardener, db: Session = connection):
    return prepare(db, user, uid, body, False)


class Confirm(Spec):
    expected: list[int]


@router.put("/{uid}/layout")
def save(uid: UUID, body: Confirm, user: User = gardener, db: Session = connection):
    result = prepare(db, user, uid, body, True)
    if body.expected != [z["step"] for z in result["zones"]]:
        raise HTTPException(409, "Spacing changed. Preview again.")
    if any(not z["count"] for z in result["zones"]):
        raise HTTPException(422, "Every selected crop needs at least one position.")
    revision = uuid4()
    db.execute(
        text("""INSERT INTO garden_layouts(garden_id,revision,spec,result)
    VALUES(:id,:rev,CAST(:spec AS jsonb),CAST(:result AS jsonb))
    ON CONFLICT(garden_id) DO UPDATE SET revision=excluded.revision,spec=excluded.spec,
    result=excluded.result,updated_at=now()"""),
        dict(
            id=uid,
            rev=revision,
            spec=body.model_dump_json(exclude={"expected", "revision"}),
            result=json.dumps(result),
        ),
    )
    db.commit()
    return dict(revision=revision)


@router.delete("/{uid}/layout")
def remove(uid: UUID, revision: UUID, user: User = gardener, db: Session = connection):
    owned(db, user, uid, True)
    r = db.execute(
        text(
            "DELETE FROM garden_layouts WHERE garden_id=:id AND revision=:rev RETURNING garden_id"
        ),
        dict(id=uid, rev=revision),
    )
    if r.scalar() is None:
        raise HTTPException(409, "Layout changed. Reload first.")
    db.commit()
    return dict(deleted=True)
