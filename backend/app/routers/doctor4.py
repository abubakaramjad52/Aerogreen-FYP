"""Private follow-ups, reviewed reference data and staff publishing."""

import asyncio, logging
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4
import sqlalchemy as sa
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict, HttpUrl, AwareDatetime
from app.database.base import Base
from app.database.connection import get_db, SessionLocal
from app.dependencies.auth import get_current_user
from app.dependencies.permissions import require
from app.models.operations import UserPreference
from app.models.crop_doctor import CropDoctorReport as Report
from app.services.notification_service import create_notification, record_audit_log


class Guide(Base):
    __tablename__ = "doctor_guides"
    code = sa.Column(sa.String(64), primary_key=True)
    crop = sa.Column(sa.String(80), nullable=False)
    draft = sa.Column(sa.JSON(), nullable=False)
    live = sa.Column(sa.JSON(none_as_null=True))
    version = sa.Column(sa.Integer, nullable=False)
    checked = sa.Column(sa.String(32))
    origin = sa.Column(sa.String(40))


class Plan(Base):
    __tablename__ = "doctor_plans"
    report = sa.Column(
        sa.Uuid,
        sa.ForeignKey("crop_doctor_reports.id", ondelete="CASCADE"),
        primary_key=True,
    )
    owner = sa.Column(
        sa.Uuid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    note = sa.Column(sa.String(800), nullable=False)
    due = sa.Column(sa.DateTime(timezone=True))
    done = sa.Column(sa.Boolean, nullable=False)
    notified = sa.Column(sa.Boolean, nullable=False)
    version = sa.Column(sa.Integer, nullable=False)
    saved = sa.Column(sa.JSON(none_as_null=True))
    follow = sa.Column(
        sa.Uuid, sa.ForeignKey("crop_doctor_reports.id", ondelete="SET NULL")
    )
    __table_args__ = (
        sa.Index("doctor_plans_owner", "owner", "done", "due"),
        sa.Index(
            "doctor_plans_due",
            "due",
            postgresql_where=sa.text("not done and not notified"),
        ),
        sa.Index("doctor_plans_follow", "follow"),
    )


router = APIRouter(prefix="/doctor-care", dependencies=[require("doctor")])
staff = APIRouter(prefix="/admin/doctor-care", dependencies=[require("admin")])
DB = Depends(get_db)
USER = Depends(get_current_user)


def now():
    return datetime.now(timezone.utc)


def fail(message, status=422):
    raise HTTPException(status, message)


def report(db, uid, rid, lock=False):
    q = sa.select(Report).where(
        Report.id == rid, Report.user_id == uid, Report.analysis_mode == "ml_model"
    )
    r = db.scalar(q.with_for_update() if lock else q)
    if r is None:
        fail("Scan unavailable.", 404)
    return r


def key(r):
    if (
        r.analysis_mode != "ml_model"
        or r.affected_part != "Leaf"
        or r.confidence_score is None
        or not 60 <= r.confidence_score <= 100
    ):
        return None
    v = r.model_version or ""
    if (
        v.split("+")[0] == "b0-test-3d1f8d812165"
        and r.condition_code.startswith("b0_")
        and r.condition_code not in {"b0_15", "b0_25"}
    ):
        return r.condition_code
    if v.startswith("pilot-"):
        return {
            ("Tomato", "early_blight"): "b0_29",
            ("Tomato", "late_blight"): "b0_30",
            ("Potato", "early_blight"): "b0_20",
            ("Potato", "late_blight"): "b0_21",
        }.get((r.plant_type, r.condition_code))


def guide(db, r):
    k = key(r)
    g = db.get(Guide, k) if k else None
    if g and g.live and g.crop == r.plant_type:
        return dict(
            **g.live, code=g.code, crop=g.crop, checked=g.checked, origin=g.origin
        )


def brief(r):
    return dict(
        id=r.id,
        plant=r.plant_type,
        name=r.condition_name,
        date=r.created_at,
        score=r.confidence_score,
        model=r.model_version,
        image=f"/api/v1/crop-doctor/scans/{r.scan_id}/image",
    )


def payload(db, r):
    g = guide(db, r)
    p = db.get(Plan, r.id)
    info = None
    if p and p.owner == r.user_id:
        info = dict(
            note=p.note,
            due=p.due,
            done=p.done,
            version=p.version,
            notified=p.notified,
            changed=p.saved != g,
            follow=brief(report(db, r.user_id, p.follow)) if p.follow else None,
        )
    return dict(guide=g, plan=info, scan=brief(r))


@router.get("/reports/{rid}")
def read(rid: UUID, user=USER, db: Session = DB):
    return payload(db, report(db, user.id, rid))


@router.get("/reports/{rid}/options")
def choices(rid: UUID, user=USER, db: Session = DB):
    r = report(db, user.id, rid)
    return [
        brief(x)
        for x in db.scalars(
            sa.select(Report)
            .where(
                Report.user_id == user.id,
                Report.plant_type == r.plant_type,
                Report.analysis_mode == "ml_model",
                Report.created_at > r.created_at,
            )
            .order_by(Report.created_at.desc())
            .limit(25)
        )
    ]


class Update(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    note: str = Field(max_length=800, default="")
    due: AwareDatetime | None = None
    done: bool = False
    version: int = Field(ge=0)
    follow: UUID | None = None


@router.put("/reports/{rid}")
def save(rid: UUID, b: Update, user=USER, db: Session = DB):
    r = report(db, user.id, rid, True)
    p = db.scalar(sa.select(Plan).where(Plan.report == rid).with_for_update())
    if (p.version if p else 0) != b.version:
        fail("Plan changed. Reload the report.", 409)
    if b.follow:
        f = report(db, user.id, b.follow)
        if (
            not r.plant_type
            or r.plant_type != f.plant_type
            or f.created_at <= r.created_at
        ):
            fail("Choose a newer scan of the same crop.")
    if not p:
        p = Plan(report=rid, owner=user.id, version=0, notified=False)
        db.add(p)
    if p.owner != user.id:
        fail("Scan unavailable.", 404)
    due = None if b.done else b.due
    if due != p.due:
        if (
            due
            and db.scalar(
                sa.select(UserPreference.notify_task_reminders).where(
                    UserPreference.user_id == user.id
                )
            )
            is False
        ):
            fail("Enable task reminders in Settings before scheduling a recheck.")
        if due and due <= now():
            fail("Choose a future reminder.")
        p.notified = False
    p.follow = b.follow
    p.due = due
    p.done = b.done
    p.note = b.note
    p.version += 1
    p.saved = guide(db, r)
    db.commit()
    return payload(db, r)


@router.get("/plans")
def plans(user=USER, db: Session = DB):
    q = (
        sa.select(Plan, Report)
        .join(Report, Plan.report == Report.id)
        .where(Plan.owner == user.id, Report.user_id == user.id)
        .order_by(Plan.done, Plan.due.asc().nulls_last(), Report.created_at.desc())
        .limit(100)
    )
    return [dict(scan=brief(r), due=p.due, done=p.done) for p, r in db.execute(q)]


def deliver(db):
    rows = db.scalars(
        sa.select(Plan)
        .where(
            ~Plan.done,
            ~Plan.notified,
            Plan.due <= now(),
            ~sa.exists().where(
                UserPreference.user_id == Plan.owner,
                UserPreference.notify_task_reminders.is_(False),
            ),
        )
        .order_by(Plan.due)
        .limit(100)
        .with_for_update(skip_locked=True)
    ).all()
    for p in rows:
        create_notification(
            db,
            p.owner,
            "doctor_recheck",
            "Time to check your plant",
            "Open Crop Doctor → Care plans. Compare a fresh photo with your earlier scan.",
            "crop_doctor_report",
            str(p.report),
        )
        p.notified = True
    db.commit()
    return len(rows)


def tick():
    with SessionLocal() as db:
        deliver(db)


async def worker():
    while True:
        try:
            await asyncio.to_thread(tick)
        except Exception:
            logging.getLogger("aerogreen").exception("Care reminder check failed")
        await asyncio.sleep(45)


class Sheet(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=2, max_length=100)
    cause: str = Field(min_length=2, max_length=160)
    signs: str = Field(min_length=5, max_length=500)
    action: str = Field(min_length=5, max_length=600)
    prevent: str = Field(min_length=5, max_length=600)
    source: HttpUrl


class Change(BaseModel):
    version: int = Field(ge=0)
    op: Literal["draft", "publish", "disable"]
    crop: str = Field(min_length=1, max_length=80)
    sheet: Sheet
    reviewed: bool = False


@staff.get("")
def all_sheets(db: Session = DB):
    return [
        dict(
            code=g.code,
            crop=g.crop,
            version=g.version,
            sheet=g.draft,
            checked=g.checked,
            published=bool(g.live),
            pending=g.live != g.draft,
        )
        for g in db.scalars(sa.select(Guide).order_by(Guide.crop, Guide.code))
    ]


@staff.put("/{code}")
def change(code: str, b: Change, user=USER, db: Session = DB):
    g = db.scalar(sa.select(Guide).where(Guide.code == code).with_for_update())
    if not g:
        if code != "new" or b.op != "draft":
            fail("Create a draft first.")
        g = Guide(code="manual_" + uuid4().hex, crop=b.crop.strip(), version=0)
        db.add(g)
    if g.version != b.version or g.crop != b.crop.strip():
        fail("Reload the latest guide.", 409)
    if (
        not g.crop
        or b.sheet.source.scheme != "https"
        or b.sheet.source.username
        or b.sheet.source.password
    ):
        fail("Use a crop name and an HTTPS reference without credentials.")
    data = b.sheet.model_dump(mode="json")
    if b.op == "draft":
        g.draft = data
    elif b.op == "disable":
        g.live = None
    else:
        if not b.reviewed or data != g.draft:
            fail("Save the draft, check its reference and confirm review first.")
        g.live = data
        g.checked = now().date().isoformat()
        g.origin = "Admin review"
    g.version += 1
    record_audit_log(
        db,
        action="care." + b.op,
        user_id=user.id,
        entity_type="guide",
        entity_id=g.code,
        details={"version": g.version},
    )
    db.commit()
    return {"ok": True}


@router.get("/library")
def library(db: Session = DB):
    return [
        dict(**g.live, code=g.code, crop=g.crop, checked=g.checked, origin=g.origin)
        for g in db.scalars(
            sa.select(Guide).where(Guide.live.is_not(None)).order_by(Guide.crop)
        )
        if g.live
    ]
