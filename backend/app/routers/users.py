from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import FarmerProfile, User, UserSession
from app.models.operations import UserPreference
from app.schemas.auth import (
    ChangePasswordRequest,
    UserPreferencesResponse,
    UserPreferencesUpdate,
    UserResponse,
    UserUpdateRequest,
)
from app.services.auth_service import serialize_user
from app.services.notification_service import record_audit_log

router = APIRouter(prefix="/users", tags=["Users & Profile"])


@router.get("/me", response_model=UserResponse)
def get_user_profile(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.patch("/me", response_model=UserResponse)
def update_user_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)

    user_fields = {"full_name", "preferred_language", "avatar_url"}
    profile_fields = {
        "province",
        "district",
        "tehsil_or_city",
        "village_or_locality",
        "farming_experience_years",
        "farm_management_type",
        "primary_crop_interests",
    }

    for k in user_fields:
        if k in updates and updates[k] is not None:
            val = updates[k].strip() if isinstance(updates[k], str) else updates[k]
            setattr(current_user, k, val)

    if any(k in updates for k in profile_fields):
        profile = current_user.farmer_profile
        if profile is None:
            profile = FarmerProfile(user_id=current_user.id)
            db.add(profile)
            current_user.farmer_profile = profile
        for k in profile_fields:
            if k in updates:
                setattr(profile, k, updates[k])

    if "preferred_language" in updates and current_user.preferences:
        current_user.preferences.language = updates["preferred_language"]

    record_audit_log(
        db,
        action="user.profile_update",
        user_id=current_user.id,
        entity_type="user",
        entity_id=str(current_user.id),
        details={"updated_fields": list(updates.keys())},
    )
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.post("/me/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="New password and confirmation password do not match.",
        )

    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    now = datetime.now(timezone.utc)
    current_sid = getattr(current_user, "_current_session_id", None)

    # Revoke other sessions while keeping the caller's active session intact.
    other_sessions = db.scalars(
        select(UserSession).where(
            UserSession.user_id == current_user.id,
            UserSession.revoked_at.is_(None),
        )
    ).all()
    for sess in other_sessions:
        if current_sid and sess.id == current_sid:
            continue
        sess.revoked_at = now

    record_audit_log(
        db,
        action="user.change_password",
        user_id=current_user.id,
        entity_type="user",
        entity_id=str(current_user.id),
    )
    db.commit()
    return {"message": "Password changed successfully."}


@router.get("/me/preferences", response_model=UserPreferencesResponse)
def get_preferences(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prefs = current_user.preferences
    if prefs is None:
        prefs = UserPreference(user_id=current_user.id, language=current_user.preferred_language)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return UserPreferencesResponse(
        language=prefs.language,
        area_unit=prefs.area_unit,
        notify_field_events=prefs.notify_field_events,
        notify_analysis_ready=prefs.notify_analysis_ready,
        notify_task_reminders=prefs.notify_task_reminders,
        notify_weather_alerts=prefs.notify_weather_alerts,
    )


@router.patch("/me/preferences", response_model=UserPreferencesResponse)
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = current_user.preferences
    if prefs is None:
        prefs = UserPreference(user_id=current_user.id, language=current_user.preferred_language)
        db.add(prefs)
        db.flush()

    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(prefs, k, v)
    if "language" in updates and updates["language"]:
        current_user.preferred_language = updates["language"]

    db.commit()
    db.refresh(prefs)
    return UserPreferencesResponse(
        language=prefs.language,
        area_unit=prefs.area_unit,
        notify_field_events=prefs.notify_field_events,
        notify_analysis_ready=prefs.notify_analysis_ready,
        notify_task_reminders=prefs.notify_task_reminders,
        notify_weather_alerts=prefs.notify_weather_alerts,
    )
