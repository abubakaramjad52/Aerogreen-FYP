from datetime import date, datetime
import uuid

from pydantic import BaseModel, Field


class CropRequirementResponse(BaseModel):
    temp_min_c: float
    temp_opt_min_c: float
    temp_opt_max_c: float
    temp_max_c: float
    ph_min: float
    ph_opt_min: float
    ph_opt_max: float
    ph_max: float
    suitable_soil_textures: list[str]
    rainfall_min_mm: float
    rainfall_max_mm: float
    water_requirement: str
    drainage_requirement: str
    max_slope_deg: float
    growing_season: str
    regional_applicability: str
    reference_source: str
    rule_version: str


class CropResponse(BaseModel):
    id: uuid.UUID
    code: str
    name_en: str
    name_ur: str | None
    category: str
    growing_season: str
    description: str | None
    requirement: CropRequirementResponse | None = None


class CropSeasonCreateRequest(BaseModel):
    parcel_id: uuid.UUID
    crop_id: uuid.UUID | None = None
    crop_name: str = Field(min_length=2, max_length=80)
    season_name: str = Field(min_length=2, max_length=100)
    sowing_date: date
    expected_harvest_date: date | None = None
    status: str = Field(default="active", pattern="^(planned|active|completed|cancelled)$")
    notes: str | None = Field(default=None, max_length=1000)


class CropSeasonUpdateRequest(BaseModel):
    crop_name: str | None = Field(default=None, min_length=2, max_length=80)
    season_name: str | None = Field(default=None, min_length=2, max_length=100)
    sowing_date: date | None = None
    expected_harvest_date: date | None = None
    status: str | None = Field(default=None, pattern="^(planned|active|completed|cancelled)$")
    notes: str | None = Field(default=None, max_length=1000)


class CropSeasonResponse(BaseModel):
    id: uuid.UUID
    parcel_id: uuid.UUID
    parcel_name: str | None = None
    crop_id: uuid.UUID | None
    crop_name: str
    season_name: str
    sowing_date: date
    expected_harvest_date: date | None
    status: str
    notes: str | None
    created_at: datetime


class TaskCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=1500)
    parcel_id: uuid.UUID | None = None
    category: str = Field(
        default="general_maintenance",
        pattern="^(irrigation|fertilization|scouting|soil_sampling|harvesting|general_maintenance)$",
    )
    due_date: datetime | None = None
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")


class TaskUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=1500)
    parcel_id: uuid.UUID | None = None
    category: str | None = Field(
        default=None,
        pattern="^(irrigation|fertilization|scouting|soil_sampling|harvesting|general_maintenance)$",
    )
    due_date: datetime | None = None
    priority: str | None = Field(default=None, pattern="^(low|medium|high)$")
    status: str | None = Field(default=None, pattern="^(pending|in_progress|completed)$")


class TaskResponse(BaseModel):
    id: uuid.UUID
    parcel_id: uuid.UUID | None
    parcel_name: str | None = None
    title: str
    description: str | None
    category: str
    due_date: datetime | None
    priority: str
    status: str
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class NotificationResponse(BaseModel):
    id: uuid.UUID
    notification_type: str
    title: str
    message: str
    is_read: bool
    read_at: datetime | None
    related_entity_type: str | None
    related_entity_id: str | None
    created_at: datetime
