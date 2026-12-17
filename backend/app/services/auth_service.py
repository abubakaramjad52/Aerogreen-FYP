from datetime import datetime, timedelta, timezone
import logging
import uuid

from fastapi import HTTPException, status
import jwt
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import (
    constant_time_compare,
    create_access_token,
    create_refresh_token,
    decode_jwt_token,
    generate_otp_code,
    hash_password,
    hash_secret_token,
    normalize_phone,
    verify_password,
)
from app.models.auth import (
    FarmerProfile,
    OTPChallenge,
    PasswordResetToken,
    Role,
    User,
    UserConsent,
    UserRole,
    UserSession,
)
from app.models.operations import UserPreference
from app.schemas.auth import (
    FarmerProfilePayload,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResendOTPRequest,
    ResetPasswordRequest,
    UserResponse,
    VerifyOTPRequest,
)
from app.services.notification_service import create_notification, record_audit_log

logger = logging.getLogger("aerogreen.auth")


def serialize_user(user: User) -> UserResponse:
    roles = [ur.role.name for ur in (user.user_roles or []) if ur.role] or ["farmer"]
    profile_payload = None
    if user.farmer_profile:
        fp = user.farmer_profile
        profile_payload = FarmerProfilePayload(
            province=fp.province,
            district=fp.district,
            tehsil_or_city=fp.tehsil_or_city,
            village_or_locality=fp.village_or_locality,
            farming_experience_years=fp.farming_experience_years,
            farm_management_type=fp.farm_management_type,
            primary_crop_interests=fp.primary_crop_interests,
        )
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        is_verified=user.is_verified,
        preferred_language=user.preferred_language,
        avatar_url=user.avatar_url,
        roles=roles,
        profile=profile_payload,
        created_at=user.created_at,
    )


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    ident = identifier.strip()
    candidates = [ident.lower()]
    try:
        candidates.append(normalize_phone(ident))
    except ValueError:
        pass

    return db.scalar(
        select(User)
        .options(
            selectinload(User.farmer_profile),
            selectinload(User.preferences),
            selectinload(User.user_roles).selectinload(UserRole.role),
        )
        .where(or_(User.email.in_(candidates), User.phone.in_(candidates)))
    )


def _issue_otp_challenge(db: Session, user: User, purpose: str) -> tuple[OTPChallenge, str]:
    settings = get_settings()
    now = datetime.now(timezone.utc)

    # Invalidate previous unconsumed challenges for the same purpose.
    previous = db.scalars(
        select(OTPChallenge).where(
            OTPChallenge.user_id == user.id,
            OTPChallenge.purpose == purpose,
            OTPChallenge.consumed_at.is_(None),
        )
    ).all()
    for old in previous:
        old.consumed_at = now

    raw_code = generate_otp_code(6)
    channel = "dev_console" if settings.allow_dev_otp else "smtp_sms_unconfigured"
    challenge = OTPChallenge(
        user_id=user.id,
        purpose=purpose,
        channel=channel,
        destination=user.email,
        code_hash=hash_secret_token(f"{user.id}:{purpose}:{raw_code}"),
        attempts=0,
        max_attempts=settings.otp_max_attempts,
        expires_at=now + timedelta(minutes=settings.otp_expire_minutes),
    )
    db.add(challenge)

    if settings.allow_dev_otp:
        # Printed ONLY on the local development backend console for evaluation; never in production.
        print(
            f"\n[AeroGreen DEV OTP] purpose={purpose} user={user.email} phone={user.phone} "
            f"code={raw_code} expires_in={settings.otp_expire_minutes}m\n",
            flush=True,
        )
        logger.info("Issued DEV console OTP for user_id=%s purpose=%s", user.id, purpose)
    else:
        logger.warning(
            "Production OTP delivery provider is not configured; challenge recorded for user_id=%s",
            user.id,
        )

    return challenge, channel


def register_user(db: Session, payload: RegisterRequest, ip_address: str | None = None) -> dict:
    if payload.password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password and confirmation password do not match.",
        )

    if not (payload.accept_terms and payload.accept_privacy and payload.accept_account_processing):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Terms & Conditions, Privacy Policy, and account processing consents are required.",
        )

    email_norm = payload.email.strip().lower()
    phone_norm = payload.phone  # Already normalized by schema validator.

    existing_email = db.scalar(select(User.id).where(User.email == email_norm))
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    existing_phone = db.scalar(select(User.id).where(User.phone == phone_norm))
    if existing_phone:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this mobile phone number already exists.",
        )

    # Ensure default 'farmer' role exists (never allow public registration to claim admin).
    farmer_role = db.scalar(select(Role).where(Role.name == "farmer"))
    if farmer_role is None:
        farmer_role = Role(name="farmer", description="Default registered farmer role")
        db.add(farmer_role)
        db.flush()

    settings = get_settings()
    requires_otp = settings.require_otp_verification
    now = datetime.now(timezone.utc)
    user = User(
        full_name=payload.full_name.strip(),
        email=email_norm,
        phone=phone_norm,
        password_hash=hash_password(payload.password),
        is_active=True,
        is_verified=not requires_otp,
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.flush()

    db.add(UserRole(user_id=user.id, role_id=farmer_role.id))
    db.add(
        FarmerProfile(
            user_id=user.id,
            province=payload.province.strip(),
            district=payload.district.strip(),
            tehsil_or_city=payload.tehsil_or_city.strip() if payload.tehsil_or_city else None,
            village_or_locality=payload.village_or_locality.strip() if payload.village_or_locality else None,
            farming_experience_years=payload.farming_experience_years,
            farm_management_type=payload.farm_management_type,
            primary_crop_interests=payload.primary_crop_interests or [],
        )
    )
    db.add(UserPreference(user_id=user.id, language=payload.preferred_language, area_unit="acres"))

    consent_rows = [
        ("terms_and_conditions", payload.accept_terms),
        ("privacy_policy", payload.accept_privacy),
        ("account_processing", payload.accept_account_processing),
        ("data_sharing_optional", payload.optional_data_sharing),
    ]
    for c_type, granted in consent_rows:
        db.add(
            UserConsent(
                user_id=user.id,
                consent_type=c_type,
                granted=granted,
                policy_version="1.0",
                granted_at=now,
            )
        )

    if requires_otp:
        _, channel = _issue_otp_challenge(db, user, purpose="account_verification")
    else:
        channel = "disabled"

    welcome_msg = (
        "Your farmer account was created. Verify your OTP code to start mapping fields."
        if requires_otp
        else "Your farmer account is ready. You can now map fields and explore AeroGreen."
    )
    create_notification(
        db,
        user_id=user.id,
        notification_type="welcome",
        title="Welcome to AeroGreen",
        message=welcome_msg,
        related_entity_type="user",
        related_entity_id=str(user.id),
    )
    record_audit_log(
        db,
        action="auth.register",
        user_id=user.id,
        entity_type="user",
        entity_id=str(user.id),
        ip_address=ip_address,
        details={"district": payload.district, "province": payload.province},
    )
    db.commit()

    user_full = _find_user_by_identifier(db, email_norm)
    assert user_full is not None

    dev_notice = (
        "Development mode active: check the backend server console for the 6-digit OTP code."
        if (requires_otp and settings.allow_dev_otp)
        else None
    )
    return {
        "message": (
            "Account registered successfully. Please enter the 6-digit verification code."
            if requires_otp
            else "Account created successfully. You can now log in."
        ),
        "requires_verification": requires_otp,
        "verification_channel": channel,
        "user": serialize_user(user_full),
        "dev_notice": dev_notice,
    }


def verify_otp(db: Session, payload: VerifyOTPRequest, ip_address: str | None = None) -> dict:
    user = _find_user_by_identifier(db, payload.identifier)
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification request.")

    now = datetime.now(timezone.utc)
    challenge = db.scalar(
        select(OTPChallenge)
        .where(
            OTPChallenge.user_id == user.id,
            OTPChallenge.purpose == payload.purpose,
            OTPChallenge.consumed_at.is_(None),
        )
        .order_by(OTPChallenge.created_at.desc())
    )
    if challenge is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active verification code found. Please request a new code.",
        )

    if challenge.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new code.",
        )

    if challenge.attempts >= challenge.max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum verification attempts exceeded. Please request a new code.",
        )

    expected_hash = hash_secret_token(f"{user.id}:{payload.purpose}:{payload.otp_code}")
    if not constant_time_compare(challenge.code_hash, expected_hash):
        challenge.attempts += 1
        db.commit()
        remaining = max(0, challenge.max_attempts - challenge.attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )

    challenge.consumed_at = now
    if payload.purpose == "account_verification":
        user.is_verified = True

    record_audit_log(
        db,
        action="auth.verify_otp",
        user_id=user.id,
        entity_type="otp_challenge",
        entity_id=str(challenge.id),
        ip_address=ip_address,
        details={"purpose": payload.purpose},
    )
    db.commit()

    return {
        "message": "Verification successful.",
        "is_verified": user.is_verified,
    }


def resend_otp(db: Session, payload: ResendOTPRequest) -> dict:
    settings = get_settings()
    user = _find_user_by_identifier(db, payload.identifier)
    if user is None:
        # Avoid leaking whether an account exists.
        return {
            "message": "If the account exists, a new verification code has been issued.",
            "cooldown_seconds": settings.otp_resend_cooldown_seconds,
        }

    now = datetime.now(timezone.utc)
    latest = db.scalar(
        select(OTPChallenge)
        .where(
            OTPChallenge.user_id == user.id,
            OTPChallenge.purpose == payload.purpose,
        )
        .order_by(OTPChallenge.created_at.desc())
    )
    if latest is not None:
        elapsed = (now - latest.created_at).total_seconds()
        if elapsed < settings.otp_resend_cooldown_seconds:
            wait = int(settings.otp_resend_cooldown_seconds - elapsed)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {wait} seconds before requesting another code.",
            )

    _, channel = _issue_otp_challenge(db, user, purpose=payload.purpose)
    db.commit()

    return {
        "message": "A new 6-digit verification code has been issued.",
        "verification_channel": channel,
        "cooldown_seconds": settings.otp_resend_cooldown_seconds,
    }


def login_user(db: Session, payload: LoginRequest, ip_address: str | None = None) -> dict:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    user = _find_user_by_identifier(db, payload.identifier)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/phone or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    if user.locked_until is not None and user.locked_until > now:
        wait_min = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account temporarily locked due to repeated failed attempts. Try again in {wait_min} minute(s).",
        )

    if not verify_password(payload.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.login_max_attempts:
            user.locked_until = now + timedelta(minutes=settings.login_lockout_minutes)
        record_audit_log(
            db,
            action="auth.login_failed",
            user_id=user.id,
            ip_address=ip_address,
            details={"attempts": user.failed_login_attempts},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/phone or password.",
        )

    if settings.require_otp_verification and not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is not yet verified. Please complete 6-digit OTP verification first.",
        )

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now

    session_id = uuid.uuid4()
    roles = [ur.role.name for ur in (user.user_roles or []) if ur.role] or ["farmer"]
    access_token, access_exp = create_access_token(user.id, roles, session_id)
    refresh_token, refresh_exp = create_refresh_token(user.id, session_id, remember_me=payload.remember_me)

    db.add(
        UserSession(
            id=session_id,
            user_id=user.id,
            refresh_token_hash=hash_secret_token(refresh_token),
            remember_me=payload.remember_me,
            device_info=payload.device_info,
            ip_address=ip_address,
            expires_at=refresh_exp,
        )
    )
    record_audit_log(
        db,
        action="auth.login",
        user_id=user.id,
        entity_type="user_session",
        entity_id=str(session_id),
        ip_address=ip_address,
    )
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_at": access_exp,
        "user": serialize_user(user),
    }


def refresh_session(db: Session, refresh_token: str, ip_address: str | None = None) -> dict:
    try:
        payload = decode_jwt_token(refresh_token, expected_type="refresh")
        user_id = uuid.UUID(payload["sub"])
        session_id = uuid.UUID(payload["sid"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )

    now = datetime.now(timezone.utc)
    session_row = db.scalar(
        select(UserSession).where(UserSession.id == session_id, UserSession.user_id == user_id)
    )
    token_hash = hash_secret_token(refresh_token)
    if (
        session_row is None
        or session_row.revoked_at is not None
        or session_row.expires_at <= now
        or not constant_time_compare(session_row.refresh_token_hash, token_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session is invalid or revoked. Please log in again.",
        )

    user = db.scalar(
        select(User)
        .options(
            selectinload(User.farmer_profile),
            selectinload(User.user_roles).selectinload(UserRole.role),
        )
        .where(User.id == user_id, User.is_active.is_(True))
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account unavailable.")

    # Rotate refresh token on every refresh call to limit replay windows.
    roles = [ur.role.name for ur in (user.user_roles or []) if ur.role] or ["farmer"]
    new_access, access_exp = create_access_token(user.id, roles, session_row.id)
    new_refresh, refresh_exp = create_refresh_token(user.id, session_row.id, remember_me=session_row.remember_me)

    session_row.refresh_token_hash = hash_secret_token(new_refresh)
    session_row.expires_at = refresh_exp
    record_audit_log(
        db,
        action="auth.refresh",
        user_id=user.id,
        entity_type="user_session",
        entity_id=str(session_row.id),
        ip_address=ip_address,
    )
    db.commit()

    return {
        "access_token": new_access,
        "refresh_token": new_refresh,
        "token_type": "bearer",
        "expires_at": access_exp,
        "user": serialize_user(user),
    }


def logout_user(db: Session, user: User, refresh_token: str | None = None, ip_address: str | None = None) -> dict:
    now = datetime.now(timezone.utc)
    session_id = getattr(user, "_current_session_id", None)
    if session_id:
        sess = db.scalar(select(UserSession).where(UserSession.id == session_id, UserSession.user_id == user.id))
        if sess and sess.revoked_at is None:
            sess.revoked_at = now

    if refresh_token:
        r_hash = hash_secret_token(refresh_token)
        sess2 = db.scalar(select(UserSession).where(UserSession.refresh_token_hash == r_hash))
        if sess2 and sess2.revoked_at is None:
            sess2.revoked_at = now

    record_audit_log(
        db,
        action="auth.logout",
        user_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    return {"message": "Logged out successfully."}


def request_password_reset(db: Session, payload: ForgotPasswordRequest, ip_address: str | None = None) -> dict:
    settings = get_settings()
    user = _find_user_by_identifier(db, payload.identifier)

    # Always return a generic message to prevent account enumeration.
    generic_response = {
        "message": "If an account matches the provided email or phone, a password recovery code has been sent.",
    }
    if user is None or not user.is_active:
        return generic_response

    now = datetime.now(timezone.utc)
    existing = db.scalars(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
    ).all()
    for old in existing:
        old.used_at = now

    code = generate_otp_code(6)
    token_row = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_secret_token(f"reset:{user.id}:{code}"),
        expires_at=now + timedelta(minutes=settings.password_reset_expire_minutes),
    )
    db.add(token_row)

    if settings.allow_dev_otp:
        print(
            f"\n[AeroGreen DEV PASSWORD RESET] user={user.email} phone={user.phone} "
            f"recovery_code={code} expires_in={settings.password_reset_expire_minutes}m\n",
            flush=True,
        )

    record_audit_log(
        db,
        action="auth.forgot_password",
        user_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    return generic_response


def reset_password(db: Session, payload: ResetPasswordRequest, ip_address: str | None = None) -> dict:
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="New password and confirmation do not match.",
        )

    user = _find_user_by_identifier(db, payload.identifier)
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired recovery code.")

    now = datetime.now(timezone.utc)
    reset_row = db.scalar(
        select(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .order_by(PasswordResetToken.created_at.desc())
    )
    if reset_row is None or reset_row.expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired recovery code.")

    if reset_row.attempts >= reset_row.max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed reset attempts. Request a new recovery code.",
        )

    expected_hash = hash_secret_token(f"reset:{user.id}:{payload.recovery_code.strip()}")
    if not constant_time_compare(reset_row.token_hash, expected_hash):
        reset_row.attempts += 1
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired recovery code.")

    reset_row.used_at = now
    user.password_hash = hash_password(payload.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None

    # Revoke all active sessions after password reset.
    active_sessions = db.scalars(
        select(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
    ).all()
    for sess in active_sessions:
        sess.revoked_at = now

    record_audit_log(
        db,
        action="auth.reset_password",
        user_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    return {"message": "Password reset successfully. Please log in with your new password."}
