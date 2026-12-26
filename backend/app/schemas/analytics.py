from datetime import datetime
from typing import Any, Literal
import uuid

from pydantic import BaseModel, Field


class CropConditions(BaseModel):
    model_config = {"extra": "forbid", "strict": True, "allow_inf_nan": False}
    month: Literal["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    season: Literal["Rabi", "Kharif", "Other"]
    water: Literal["Low", "Medium", "High"]
    hours: float = Field(ge=0, le=24)
    soil: Literal["Unknown","Clay","Clay Loam","Loam","Sandy Loam","Sand","Silt Loam"] = "Unknown"
    ph: float | None = Field(default=None, ge=0, le=14)


class AnalysisRunCreateRequest(BaseModel):
    crop_conditions: CropConditions | None = None
    geometry: dict[str, Any]
    parcel_id: uuid.UUID | None = None
    parcel_version_id: uuid.UUID | None = None
    allow_demo_fallback: bool = True
    run_synchronously: bool = Field(
        default=False,
        description="If false (default), returns HTTP 202 with immediate geometry metrics and runs external analytics asynchronously.",
    )


class LandCoverItemResponse(BaseModel):
    category: str
    percentage: float
    area_sqm: float
    source_dataset: str
    dataset_date: str | None
    spatial_resolution_m: float | None
    valid_coverage_pct: float | None
    uncertainty_note: str | None
    is_demonstration: bool


class EnvironmentalObservationResponse(BaseModel):
    parameter_key: str
    label: str
    value_numeric: float | None
    value_text: str | None
    unit: str | None
    depth_interval: str | None
    observation_type: str
    source_name: str
    reference_period: str | None
    limitations: str | None
    is_available: bool


class CropSuitabilityItemResponse(BaseModel):
    crop_id: uuid.UUID
    crop_name: str
    suitability_category: str
    preliminary_score: float | None
    reasoning: str
    supporting_factors: list[str]
    limiting_factors: list[str]
    missing_information: list[str]
    recommended_next_assessment: str | None
    data_sources: list[str]
    rule_version: str


class AnalysisRunResponse(BaseModel):
    id: uuid.UUID
    parcel_id: uuid.UUID | None
    parcel_version_id: uuid.UUID | None
    status: str
    stage_status: dict[str, str]
    crop_conditions: CropConditions | None = None
    geometry_metrics: dict[str, Any]
    constructed_area_detected: bool
    built_up_percentage: float | None
    built_up_area_sqm: float | None
    constructed_warning_message: str | None
    is_demonstration_data: bool
    data_quality: dict[str, Any]
    error_message: str | None
    land_cover: list[LandCoverItemResponse] = []
    environmental_observations: list[EnvironmentalObservationResponse] = []
    crop_suitability: list[CropSuitabilityItemResponse] = []
    created_at: datetime
    completed_at: datetime | None
