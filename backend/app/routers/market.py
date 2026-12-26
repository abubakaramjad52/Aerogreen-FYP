"""Seller-owned offers, buyer discovery and reported listing review."""

from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Query
import sqlalchemy as sa
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import insert
from geoalchemy2 import Geography, Geometry
from app.dependencies.permissions import require
from app.database.connection import get_db
from app.models.auth import User
from app.models.crops import Crop
from app.models.market import Listing as L, Bookmark, Report
from app.schemas.market import Offer, Flag, clean_photos

router = APIRouter(prefix="/market", tags=["Smart Market"])
db_dep = Depends(get_db)


def point(lat, lng):
    return sa.cast(
        sa.func.ST_SetSRID(sa.func.ST_MakePoint(lng, lat), 4326), Geography("POINT", srid=4326)
    )


def unavailable():
    raise HTTPException(404, "Listing unavailable. Refresh the market.")


def owned(db, user, uid):
    row = db.scalar(
        sa.select(L)
        .where(L.id == uid, L.seller_id == user.id, L.status != "removed")
        .with_for_update()
    )
    if not row:
        unavailable()
    return row


def write(db, row, body):
    if row.status != "active":
        raise HTTPException(409, "Only active listings can be changed.")
    if not body.share_contact:
        raise HTTPException(422, "Please consent to sharing your contact with signed-in buyers.")
    if not db.get(Crop, body.crop_id):
        raise HTTPException(422, "Choose a valid crop.")
    try:
        row.photos, row.thumbnail = clean_photos(body.photos)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    for key in (
        "crop_id",
        "price_kg",
        "quantity_kg",
        "area",
        "description",
        "quality",
        "delivery",
        "harvest",
    ):
        setattr(row, key, getattr(body, key))
    # Publish only a rounded pickup point, never the exact parcel centroid.
    row.location = point(round(body.lat, 2), round(body.lng, 2))
    db.add(row)
    db.commit()
    return {"id": row.id, "status": row.status}


@router.post("/mine", status_code=201)
def publish(body: Offer, user: User = require("farm"), db: Session = db_dep):
    return write(db, L(id=uuid4(), seller_id=user.id, status="active"), body)


@router.put("/mine/{uid}")
def update(uid: UUID, body: Offer, user: User = require("farm"), db: Session = db_dep):
    return write(db, owned(db, user, uid), body)


@router.post("/mine/{uid}/sold")
def sell(uid: UUID, user: User = require("farm"), db: Session = db_dep):
    row = owned(db, user, uid)
    row.status = "sold"
    db.commit()
    return {"status": "sold"}


@router.delete("/mine/{uid}")
def remove(uid: UUID, user: User = require("farm"), db: Session = db_dep):
    db.delete(owned(db, user, uid))
    db.commit()
    return {"deleted": True}


def query(buyer=None, distance=None):
    saved = (
        sa.literal(False)
        if buyer is None
        else sa.exists().where(Bookmark.listing_id == L.id, Bookmark.buyer_id == buyer)
    )
    coords = sa.cast(L.location, Geometry("POINT", srid=4326))
    return (
        sa.select(
            L,
            Crop.name_en,
            Crop.name_ur,
            User.full_name,
            saved,
            sa.func.ST_Y(coords),
            sa.func.ST_X(coords),
            distance if distance is not None else sa.literal(None),
        )
        .select_from(L)
        .join(User, L.seller_id == User.id)
        .join(Crop, L.crop_id == Crop.id)
        .where(User.is_active.is_(True))
    )


def serialize(result, detail=False):
    if result is None:
        unavailable()
    row, name, urdu, seller, saved, lat, lng, km = result
    data = dict(
        id=row.id,
        crop_id=row.crop_id,
        crop=name,
        urdu=urdu,
        seller=seller,
        quantity_kg=str(row.quantity_kg),
        price_kg=str(row.price_kg),
        area=row.area,
        lat=lat,
        lng=lng,
        description=row.description,
        quality=row.quality,
        delivery=row.delivery,
        harvest=row.harvest,
        status=row.status,
        saved=saved,
        distance_km=None if km is None else round(km, 1),
        created_at=row.created_at,
    )
    if detail:
        data["photos"] = row.photos
    else:
        data["thumbnail"] = row.thumbnail
    return data


def page(db, stmt, offset):
    results = db.execute(stmt.order_by(L.created_at.desc(), L.id).offset(offset).limit(13)).all()
    return {"items": [serialize(r) for r in results[:12]], "more": len(results) > 12}


@router.get("/mine")
def mine(offset: int = Query(0, ge=0), user: User = require("farm"), db: Session = db_dep):
    return page(db, query().where(L.seller_id == user.id, L.status != "removed"), offset)


@router.get("/mine/{uid}")
def own_details(uid: UUID, user: User = require("farm"), db: Session = db_dep):
    return serialize(
        db.execute(
            query().where(L.id == uid, L.seller_id == user.id, L.status != "removed")
        ).first(),
        True,
    )


@router.get("/listings")
def search(
    q: str = Query("", max_length=100),
    min_kg: float = Query(0, ge=0, allow_inf_nan=False),
    max_price: float | None = Query(None, gt=0, allow_inf_nan=False),
    lat: float | None = Query(None, ge=-90, le=90),
    lng: float | None = Query(None, ge=-180, le=180),
    radius_km: float | None = Query(None, gt=0, le=20000),
    saved: bool = False,
    offset: int = Query(0, ge=0),
    user: User = require("buy"),
    db: Session = db_dep,
):
    if (lat is None) != (lng is None) or (radius_km is not None and lat is None):
        raise HTTPException(422, "Enable nearby search for distance filtering.")
    origin = point(lat, lng) if lat is not None else None
    km = sa.func.ST_Distance(L.location, origin) / 1000.0 if origin is not None else None
    stmt = query(user.id, km).where(L.status == "active", L.quantity_kg >= min_kg)
    if max_price is not None:
        stmt = stmt.where(L.price_kg <= max_price)
    if q.strip():
        stmt = stmt.where(
            sa.or_(
                *(
                    col.icontains(q.strip(), autoescape=True)
                    for col in (Crop.name_en, Crop.name_ur, L.area)
                )
            )
        )
    if saved:
        stmt = stmt.where(
            sa.exists().where(Bookmark.buyer_id == user.id, Bookmark.listing_id == L.id)
        )
    if radius_km is not None:
        stmt = stmt.where(sa.func.ST_DWithin(L.location, origin, radius_km * 1000))
    if km is not None:
        stmt = stmt.order_by(km)
    return page(db, stmt, offset)


@router.get("/listings/{uid}")
def details(uid: UUID, user: User = require("buy"), db: Session = db_dep):
    return serialize(
        db.execute(query(user.id).where(L.id == uid, L.status == "active")).first(), True
    )


def available(db, uid):
    seller = db.scalar(
        sa.select(User)
        .join(L, L.seller_id == User.id)
        .where(L.id == uid, L.status == "active", User.is_active.is_(True))
        .with_for_update(read=True, of=L)
    )
    if not seller:
        unavailable()
    return seller


@router.get("/listings/{uid}/contact")
def contact(uid: UUID, user: User = require("buy"), db: Session = db_dep):
    return {"phone": available(db, uid).phone}


@router.put("/listings/{uid}/save")
def bookmark(uid: UUID, user: User = require("buy"), db: Session = db_dep):
    available(db, uid)
    db.execute(insert(Bookmark).values(buyer_id=user.id, listing_id=uid).on_conflict_do_nothing())
    db.commit()
    return {"saved": True}


@router.delete("/listings/{uid}/save")
def forget(uid: UUID, user: User = require("buy"), db: Session = db_dep):
    db.execute(sa.delete(Bookmark).where(Bookmark.buyer_id == user.id, Bookmark.listing_id == uid))
    db.commit()
    return {"saved": False}


@router.post("/listings/{uid}/report")
def flag(uid: UUID, body: Flag, user: User = require("buy"), db: Session = db_dep):
    available(db, uid)
    db.execute(
        insert(Report)
        .values(buyer_id=user.id, listing_id=uid, reason=body.reason)
        .on_conflict_do_nothing()
    )
    db.commit()
    return {"reported": True}


@router.get("/reports")
def reports(offset: int = Query(0, ge=0), user: User = require("admin"), db: Session = db_dep):
    rows = db.execute(
        query()
        .add_columns(Report.reason, Report.buyer_id)
        .join(Report, Report.listing_id == L.id)
        .where(L.status == "active")
        .order_by(Report.created_at.desc(), Report.listing_id, Report.buyer_id)
        .offset(offset)
        .limit(13)
    ).all()
    return {
        "items": [dict(serialize(r[:8]), reason=r[8], reporter=r[9]) for r in rows[:12]],
        "more": len(rows) > 12,
    }


@router.delete("/reports/{uid}/{buyer_id}")
def dismiss(uid: UUID, buyer_id: UUID, user: User = require("admin"), db: Session = db_dep):
    db.execute(sa.delete(Report).where(Report.listing_id == uid, Report.buyer_id == buyer_id))
    db.commit()
    return {"dismissed": True}


@router.delete("/listings/{uid}")
def moderate(uid: UUID, user: User = require("admin"), db: Session = db_dep):
    result = db.execute(
        sa.update(L).where(L.id == uid, L.status == "active").values(status="removed")
    )
    if not result.rowcount:
        unavailable()
    db.commit()
    return {"removed": True}
