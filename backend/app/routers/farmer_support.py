"""Single-worker, short lived support sessions. Never retain a location trail."""

from dataclasses import dataclass
from threading import Lock, Timer
from time import monotonic
from typing import Literal
from uuid import UUID, uuid4
import sqlalchemy as sa
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from app.dependencies.auth import get_current_user
from app.dependencies.permissions import require
from app.database.connection import get_db
from app.models.auth import User, UserSession
from app.models.market import Listing, Report


def no_cache(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(prefix="/support", dependencies=[Depends(no_cache)])
staff = [require("admin")]
actor = Depends(get_current_user)
lock = Lock()


class Start(BaseModel):
    model_config = ConfigDict(extra="forbid")
    location: StrictBool


class Pulse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    section: Literal[
        "Home",
        "Market",
        "Gardens",
        "Fields",
        "Doctor",
        "Weather",
        "Tasks",
        "Map",
        "Account",
        "Other",
    ]
    lat: int | None = Field(default=None, ge=-9000, le=9000, strict=True)
    lon: int | None = Field(default=None, ge=-18000, le=18000, strict=True)


@dataclass
class Share:
    token: UUID
    sid: UUID
    gps: bool
    start: float
    seen: float
    pulse: Pulse | None = None

    def remaining(self):
        return min(self.start + 300, self.seen + 40) - monotonic()


active: dict[UUID, Share] = {}


def schedule(uid, token, delay):
    timer = Timer(delay, expire, args=(uid, token))
    timer.daemon = True
    timer.start()


def expire(uid, token):
    with lock:
        s = active.get(uid)
        if s and s.token == token:
            left = s.remaining()
            if left <= 0:
                active.pop(uid)
            else:
                schedule(uid, token, left)


@router.post("/start")
def start(body: Start, user=actor):
    now = monotonic()
    s = Share(uuid4(), user._current_session_id, body.location, now, now)
    with lock:
        old = active.get(user.id)
        if old and old.remaining() > 0:
            raise HTTPException(409, "Sharing already started.")
        active[user.id] = s
        schedule(user.id, s.token, 40)
    return {"id": s.token}


@router.put("/share/{token}")
def update(token: UUID, body: Pulse, user=actor):
    with lock:
        s = active.get(user.id)
        if (
            not s
            or s.token != token
            or s.sid != user._current_session_id
            or s.remaining() <= 0
        ):
            raise HTTPException(410, "Sharing ended.")
        if (body.lat is None) != (body.lon is None) or (
            body.lat is not None and not s.gps
        ):
            raise HTTPException(422, "Invalid area.")
        s.seen = monotonic()
        s.pulse = body
    return {"ok": True}


@router.delete("/share/{token}")
def stop(token: UUID, user=actor):
    with lock:
        s = active.get(user.id)
        if s and s.token == token and s.sid == user._current_session_id:
            active.pop(user.id)
    return {"ok": True}


@router.get("/review/{uid}", dependencies=staff)
def review(uid: UUID, db=Depends(get_db)):
    total = db.scalar(
        sa.select(sa.func.count()).select_from(Listing).where(Listing.seller_id == uid)
    )
    reports = db.scalar(
        sa.select(sa.func.count())
        .select_from(Report)
        .join(Listing, Listing.id == Report.listing_id)
        .where(Listing.seller_id == uid)
    )
    return {"listings": total, "reports": reports}


@router.get("/live/{uid}", dependencies=staff)
def live(uid: UUID, db=Depends(get_db)):
    with lock:
        s = active.get(uid)
        if not s or not s.pulse or s.remaining() <= 0:
            return {"live": False}
    valid = db.scalar(
        sa.select(UserSession.id)
        .join(User, User.id == UserSession.user_id)
        .where(
            User.id == uid,
            User.is_active.is_(True),
            UserSession.id == s.sid,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > sa.func.now(),
        )
    )
    with lock:
        if not valid or active.get(uid) is not s or s.remaining() <= 0:
            return {"live": False}
        return {
            "live": True,
            "age": int(monotonic() - s.seen),
            "ttl": int(s.remaining()),
            **s.pulse.model_dump(),
        }
