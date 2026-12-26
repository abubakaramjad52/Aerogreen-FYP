from datetime import datetime
import uuid

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.core.roles import PublicRole
from app.core.security import normalize_phone, validate_password_strength


class FarmerProfilePayload(BaseModel):
    province: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    tehsil_or_city: str | None = Field(default=None, max_length=100)
    village_or_locality: str | None = Field(default=None, max_length=120)
    farming_experience_years: int | None = Field(default=None, ge=0, le=90)
    farm_management_type: str | None = Field(default=None, max_length=50)
    primary_crop_interests: list[str] | None = None


class RegisterRequest(BaseModel):
    model_config = {"extra": "forbid"}
    account_type: PublicRole = "farmer"
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=8, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    preferred_language: str = Field(default="en", pattern="^(en|ur)$")

    # Farmer profile fields
    province: str = Field(min_length=2, max_length=80)
    district: str = Field(min_length=2, max_length=80)
    tehsil_or_city: str | None = Field(default=None, max_length=100)
    village_or_locality: str | None = Field(default=None, max_length=120)
    farming_experience_years: int | None = Field(default=None, ge=0, le=90)
    farm_management_type: str | None = Field(default=None, max_length=50)
    primary_crop_interests: list[str] | None = None

    # Consent flags
    accept_terms: bool
    accept_privacy: bool
    accept_account_processing: bool
    optional_data_sharing: bool = False

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        return normalize_phone(v)

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        validate_password_strength(v)
        return v


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255, description="Registered email or phone number")
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = True
    device_info: str | None = Field(default=None, max_length=255)


class VerifyOTPRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    otp_code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    purpose: str = Field(default="account_verification")


class ResendOTPRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    purpose: str = Field(default="account_verification")


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    recovery_code: str = Field(min_length=6, max_length=64)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, v: str) -> str:
        validate_password_strength(v)
        return v


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(min_length=10)


class LogoutRequest(BaseModel):
    refresh_token: str | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, v: str) -> str:
        validate_password_strength(v)
        return v


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_language: str | None = Field(default=None, pattern="^(en|ur)$")
    avatar_url: str | None = Field(default=None, max_length=500)
    province: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    tehsil_or_city: str | None = Field(default=None, max_length=100)
    village_or_locality: str | None = Field(default=None, max_length=120)
    farming_experience_years: int | None = Field(default=None, ge=0, le=90)
    farm_management_type: str | None = Field(default=None, max_length=50)
    primary_crop_interests: list[str] | None = None


class UserPreferencesResponse(BaseModel):
    language: str
    area_unit: str
    notify_field_events: bool
    notify_analysis_ready: bool
    notify_task_reminders: bool
    notify_weather_alerts: bool


class UserPreferencesUpdate(BaseModel):
    language: str | None = Field(default=None, pattern="^(en|ur)$")
    area_unit: str | None = Field(default=None, pattern="^(sqm|hectares|acres|kanals|marlas)$")
    notify_field_events: bool | None = None
    notify_analysis_ready: bool | None = None
    notify_task_reminders: bool | None = None
    notify_weather_alerts: bool | None = None


class UserResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
    phone: str
    is_verified: bool
    preferred_language: str
    avatar_url: str | None
    roles: list[str]
    profile: FarmerProfilePayload | None = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: UserResponse


class RegisterResponse(BaseModel):
    message: str
    requires_verification: bool = True
    verification_channel: str
    user: UserResponse
    dev_notice: str | None = None
