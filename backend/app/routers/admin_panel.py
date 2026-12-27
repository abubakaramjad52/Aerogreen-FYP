"""Staff-only operations. Never expose password hashes or session credentials."""

from datetime import datetime, timedelta, timezone
from uuid import UUID
from typing import Literal
import sqlalchemy as sa
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, EmailStr, AwareDatetime, field_validator
from app.dependencies.permissions import require
from app.dependencies.auth import get_current_user
from app.database.connection import get_db
from app.core.security import normalize_phone, hash_password, validate_password_strength
from app.core.roles import PublicRole
from app.models.auth import User, UserRole, Role, UserSession, FarmerProfile
from app.models.market import Listing, Report
from app.models.crops import Crop
from app.models.gis import Parcel
from app.models.operations import Notification, AuditLog, UserPreference
from app.models.announcements import Announcement as Notice
from app.services.notification_service import record_audit_log, create_notification

admin = require("admin")
router = APIRouter(prefix="/admin", tags=["Admin panel"], dependencies=[admin])
presence = APIRouter(tags=["Notifications"])
DB = Depends(get_db)
now = lambda: datetime.now(timezone.utc)
PKT = timezone(timedelta(hours=5))
public = ("farmer", "home_gardener", "agri_buyer")


def fail(code, message):
    raise HTTPException(code, message)


def finish(db, actor, event, target):
    record_audit_log(
        db,
        action="panel." + event,
        user_id=actor.id,
        entity_type=event.split(".")[0],
        entity_id=str(target),
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        fail(409, "This change conflicts with an existing record.")
    return {"ok": True, "id": target}


def count(db, model, *criteria):
    return db.scalar(sa.select(sa.func.count()).select_from(model).where(*criteria))


def live_sessions():
    return sa.select(UserSession.user_id).where(
        UserSession.revoked_at.is_(None), UserSession.expires_at > sa.func.now()
    )


def signed():
    return sa.and_(User.is_active, User.id.in_(live_sessions()))


def online():
    return sa.and_(
        User.is_active,
        User.id.in_(
            live_sessions().where(UserSession.last_seen_at >= now() - timedelta(minutes=2))
        ),
    )


@presence.post("/presence")
def ping(actor: User = Depends(get_current_user), db: Session = DB):
    db.execute(
        sa.update(UserSession)
        .where(
            UserSession.id == actor._current_session_id,
            UserSession.user_id == actor.id,
            UserSession.revoked_at.is_(None),
        )
        .values(last_seen_at=now())
    )
    notice = db.scalar(
        sa.select(Notification)
        .where(
            Notification.user_id == actor.id,
            Notification.related_entity_type == "announcement",
            Notification.is_read.is_(False),
        )
        .order_by(Notification.created_at.desc())
        .limit(1)
    )
    db.commit()
    return {
        "notice": (
            {
                "id": notice.id,
                "title": notice.title,
                "message": notice.message,
                "revision": notice.created_at,
            }
            if notice
            else None
        )
    }


@router.get("/overview")
def overview(db: Session = DB):
    totals = db.execute(
        sa.select(
            sa.func.count(User.id),
            sa.func.count().filter(signed()),
            sa.func.count().filter(online()),
            sa.func.count().filter(~User.is_active),
        ).where(User.archived_at.is_(None))
    ).one()
    roles = db.execute(
        sa.select(Role.name, sa.func.count())
        .select_from(Role)
        .join(UserRole, UserRole.role_id == Role.id)
        .join(User, User.id == UserRole.user_id)
        .where(User.archived_at.is_(None))
        .group_by(Role.name)
    ).all()
    logs = db.execute(
        sa.select(AuditLog.action, AuditLog.created_at, User.full_name)
        .outerjoin(User, User.id == AuditLog.user_id)
        .where(AuditLog.action.startswith("panel."))
        .order_by(AuditLog.created_at.desc())
        .limit(6)
    )
    return dict(
        users=totals[0],
        signed_in=totals[1],
        online=totals[2],
        blocked=totals[3],
        roles=dict(roles),
        fields=count(db, Parcel),
        crops=count(db, Crop),
        listings=count(
            db,
            Listing,
            Listing.status == "active",
            Listing.seller_id.in_(sa.select(User.id).where(User.is_active)),
        ),
        reports=count(
            db,
            Report,
            Report.listing_id.in_(sa.select(Listing.id).where(Listing.status == "active")),
        ),
        notices=count(db, Notice, Notice.state == "published"),
        as_of=now(),
        activity=[dict(action=a[6:], time=t, actor=n) for a, t, n in logs],
    )


class Account(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(max_length=32)
    role: PublicRole

    @field_validator("full_name")
    @classmethod
    def name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Enter a full name")
        return v.strip()

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v):
        return normalize_phone(v)


class NewAccount(Account):
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def strong(cls, v):
        validate_password_strength(v)
        return v


def roles_for(user):
    return sorted(x.role.name for x in user.user_roles)


def manageable(row, actor):
    roles = roles_for(row)
    return actor.id != row.id and len(roles) == 1 and roles[0] in public


def target(db, uid, actor):
    row = db.scalar(sa.select(User).where(User.id == uid).with_for_update())
    if not row:
        fail(404, "Account not found.")
    if not manageable(row, actor):
        fail(403, "Staff and multi-role accounts are protected.")
    return row


def revoke(db, uid):
    db.execute(
        sa.update(UserSession)
        .where(UserSession.user_id == uid, UserSession.revoked_at.is_(None))
        .values(revoked_at=now())
    )


def role_id(db, name):
    rid = db.scalar(sa.select(Role.id).where(Role.name == name))
    if not rid:
        fail(409, "Seed the account roles first.")
    return rid


@router.get("/users")
def users(
    q: str = Query("", max_length=100),
    state: Literal["all", "online", "signed_in", "blocked", "archived"] = "all",
    offset: int = Query(0, ge=0),
    actor: User = admin,
    db: Session = DB,
):
    stmt = sa.select(User, signed(), online()).where(
        User.archived_at.is_not(None) if state == "archived" else User.archived_at.is_(None)
    )
    if q.strip():
        stmt = stmt.where(
            sa.or_(
                *(
                    c.icontains(q.strip(), autoescape=True)
                    for c in (User.full_name, User.email, User.phone)
                )
            )
        )
    if state in ("online", "signed_in", "blocked"):
        stmt = stmt.where(
            {"online": online(), "signed_in": signed(), "blocked": ~User.is_active}[state]
        )
    rows = db.execute(stmt.order_by(User.created_at.desc(), User.id).offset(offset).limit(16)).all()
    return dict(
        more=len(rows) > 15,
        items=[
            dict(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                phone=u.phone,
                roles=roles_for(u),
                editable=manageable(u, actor),
                active=u.is_active,
                archived=bool(u.archived_at),
                signed_in=login,
                online=seen,
                last_login=u.last_login_at,
            )
            for u, login, seen in rows[:15]
        ],
    )


@router.post("/users", status_code=201)
def add(body: NewAccount, actor: User = admin, db: Session = DB):
    role = role_id(db, body.role)
    row = User(
        full_name=body.full_name,
        email=body.email.lower(),
        phone=body.phone,
        password_hash=hash_password(body.password),
        is_verified=False,
        is_active=True,
    )
    db.add(row)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        fail(409, "Email or phone already registered.")
    db.add_all(
        [
            UserRole(user_id=row.id, role_id=role),
            UserPreference(user_id=row.id),
            FarmerProfile(user_id=row.id),
        ]
    )
    return finish(db, actor, "user.created", row.id)


@router.put("/users/{uid}")
def edit(uid: UUID, body: Account, actor: User = admin, db: Session = DB):
    row = target(db, uid, actor)
    if row.archived_at:
        fail(409, "Restore the account before editing.")
    new_role = role_id(db, body.role)
    if row.email != body.email.lower() or row.phone != body.phone:
        row.is_verified = False
    row.full_name, row.email, row.phone = body.full_name, body.email.lower(), body.phone
    if (
        roles_for(row) == ["farmer"]
        and body.role != "farmer"
        and count(db, Listing, Listing.seller_id == uid, Listing.status == "active")
    ):
        fail(409, "Remove active seller listings before changing this role.")
    row.user_roles[0].role_id = new_role
    revoke(db, uid)
    return finish(db, actor, "user.updated", uid)


@router.post("/users/{uid}/{action}")
def status(
    uid: UUID,
    action: Literal["block", "unblock", "logout", "archive", "restore"],
    actor: User = admin,
    db: Session = DB,
):
    row = target(db, uid, actor)
    if bool(row.archived_at) != (action == "restore"):
        fail(409, "Account state changed. Refresh the list.")
    if action == "archive":
        row.archived_at = now()
    if action == "restore":
        row.archived_at = None
    if action != "logout":
        row.is_active = action in ("unblock", "restore")
    if action in ("logout", "block", "archive"):
        revoke(db, uid)
    return finish(db, actor, "user." + action, uid)


@router.get("/listings")
def listings(
    q: str = Query("", max_length=100),
    state: Literal["all", "active", "sold", "removed", "reported"] = "all",
    offset: int = Query(0, ge=0),
    db: Session = DB,
):
    reports = (
        sa.select(sa.func.count())
        .select_from(Report)
        .where(Report.listing_id == Listing.id)
        .scalar_subquery()
    )
    stmt = (
        sa.select(Listing, User.full_name, User.is_active, Crop.name_en, reports)
        .join_from(Listing, User, User.id == Listing.seller_id)
        .join_from(Listing, Crop, Crop.id == Listing.crop_id)
    )
    if state == "reported":
        stmt = stmt.where(reports > 0, Listing.status == "active")
    elif state != "all":
        stmt = stmt.where(Listing.status == state)
    if q.strip():
        stmt = stmt.where(
            sa.or_(
                *(
                    c.icontains(q.strip(), autoescape=True)
                    for c in (User.full_name, Crop.name_en, Listing.area)
                )
            )
        )
    rows = db.execute(
        stmt.order_by(Listing.created_at.desc(), Listing.id).offset(offset).limit(16)
    ).all()
    return dict(
        more=len(rows) > 15,
        items=[
            dict(
                id=l.id,
                crop=c,
                seller=n,
                active=a,
                area=l.area,
                price=str(l.price_kg),
                kg=str(l.quantity_kg),
                thumbnail=l.thumbnail,
                status=l.status,
                reports=r,
            )
            for l, n, a, c, r in rows[:15]
        ],
    )


@router.get("/listings/{uid}")
def inspect(uid: UUID, db: Session = DB):
    row = db.get(Listing, uid)
    if not row:
        fail(404, "Listing no longer available.")
    return dict(
        photos=row.photos,
        description=row.description,
        quality=row.quality,
        delivery=row.delivery,
        reports=[
            dict(buyer_id=r.buyer_id, reason=r.reason)
            for r in db.scalars(sa.select(Report).where(Report.listing_id == uid))
        ],
    )


@router.post("/listings/{uid}/{action}")
def moderate(
    uid: UUID, action: Literal["remove", "restore"], actor: User = admin, db: Session = DB
):
    row = db.scalar(sa.select(Listing).where(Listing.id == uid).with_for_update())
    if not row:
        fail(404, "Listing no longer available.")
    if row.status != ("active" if action == "remove" else "removed"):
        fail(409, "Refresh the listing status.")
    if action == "restore" and not db.scalar(
        sa.select(User.id)
        .join(UserRole, UserRole.user_id == User.id)
        .join(Role, Role.id == UserRole.role_id)
        .where(User.id == row.seller_id, User.is_active, Role.name == "farmer")
    ):
        fail(409, "An active farmer account is required to restore this listing.")
    row.status = "removed" if action == "remove" else "active"
    crop = db.get(Crop, row.crop_id)
    create_notification(
        db,
        row.seller_id,
        "moderation",
        "Market listing " + row.status,
        crop.name_en + " · " + row.area + " — updated by an administrator.",
    )
    return finish(db, actor, "listing." + action, uid)


class Content(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=3, max_length=1200)
    eta: AwareDatetime | None = None


class Broadcast(Content):
    kind: Literal["issue", "update", "news"]
    audience: Literal["all", "farmer", "agri_buyer", "home_gardener", "individual"]
    recipient_id: UUID | None = None


def render(n):
    labels = {"issue": "Service issue", "update": "Major update", "news": "Notice"}
    prefix = (
        labels[n.kind]
        if n.state == "published"
        else ("Resolved" if n.kind == "issue" else "Completed")
    )
    extra = ""
    if n.eta and n.state == "published":
        extra = (
            "\n"
            + ("Expected fix" if n.kind == "issue" else "Expected time")
            + n.eta.astimezone(PKT).strftime(" · %d %b %Y, %H:%M PKT")
        )
    return prefix + " · " + n.title, n.message + extra


def delivery(n):
    return (
        Notification.related_entity_type == "announcement",
        Notification.related_entity_id == str(n.id),
    )


def require_eta(kind, body):
    if kind == "issue" and not body.eta:
        fail(422, "Enter an expected fix time.")
    if body.eta and body.eta <= now():
        fail(422, "Choose a future time.")


@router.post("/notices", status_code=201)
def publish(body: Broadcast, actor: User = admin, db: Session = DB):
    require_eta(body.kind, body)
    ids = sa.select(User.id).where(User.is_active)
    if body.audience == "individual":
        if not body.recipient_id:
            fail(422, "Choose a user.")
        ids = ids.where(User.id == body.recipient_id)
    elif body.recipient_id:
        fail(422, "A personal message must use the individual audience.")
    elif body.audience != "all":
        ids = (
            ids.join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
            .where(Role.name == body.audience)
        )
    recipients = db.scalars(ids.distinct()).all()
    if not recipients:
        fail(409, "No active accounts in this audience.")
    n = Notice(author_id=actor.id, state="published", **body.model_dump())
    db.add(n)
    db.flush()
    title, message = render(n)
    for uid in recipients:
        create_notification(db, uid, "admin_" + n.kind, title, message, "announcement", str(n.id))
    return dict(finish(db, actor, "notice.published", n.id), sent=len(recipients))


@router.get("/notices")
def history(offset: int = Query(0, ge=0), db: Session = DB):
    rows = db.scalars(
        sa.select(Notice).order_by(Notice.updated_at.desc(), Notice.id).offset(offset).limit(16)
    ).all()
    result = []
    for n in rows[:15]:
        total, opened = db.execute(
            sa.select(sa.func.count(), sa.func.count().filter(Notification.is_read))
            .select_from(Notification)
            .where(*delivery(n))
        ).one()
        result.append(
            dict(
                id=n.id,
                title=n.title,
                message=n.message,
                eta=n.eta,
                kind=n.kind,
                state=n.state,
                audience=n.audience,
                recipient=(
                    db.scalar(sa.select(User.full_name).where(User.id == n.recipient_id))
                    if n.recipient_id
                    else None
                ),
                updated=n.updated_at,
                sent=total,
                read=opened,
            )
        )
    return dict(items=result, more=len(rows) > 15)


@router.post("/notices/{uid}/{action}")
def change_notice(
    uid: UUID,
    action: Literal["edit", "resolve", "withdraw"],
    body: Content | None = None,
    actor: User = admin,
    db: Session = DB,
):
    n = db.scalar(sa.select(Notice).where(Notice.id == uid).with_for_update())
    if not n:
        fail(404, "Notice not found.")
    if n.state == "withdrawn" or (n.state == "resolved" and action != "withdraw"):
        fail(409, "This announcement is closed.")
    if action == "withdraw":
        n.state = "withdrawn"
        db.execute(sa.delete(Notification).where(*delivery(n)))
    else:
        if action == "edit":
            if not body:
                fail(422, "Enter the updated message.")
            require_eta(n.kind, body)
            n.title, n.message, n.eta = body.title, body.message, body.eta
        else:
            n.state = "resolved"
            n.message = (
                body.message
                if body
                else (
                    "Service has been restored."
                    if n.kind == "issue"
                    else "This update is complete."
                )
            )
            n.eta = None
        title, text = render(n)
        db.execute(
            sa.update(Notification)
            .where(*delivery(n))
            .values(title=title, message=text, is_read=False, read_at=None, created_at=now())
        )
    n.updated_at = now()
    return finish(db, actor, "notice." + action, uid)
