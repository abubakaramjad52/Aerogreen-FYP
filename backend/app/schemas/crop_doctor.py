from datetime import datetime
import uuid

from pydantic import BaseModel, Field


class PlantDiseaseResponse(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    pathogen_type: str
    scientific_name: str | None
    short_description: str
    affected_crops: list[str]
    affected_parts: list[str]
    symptoms: list[str]
    causes: list[str]
    recommended_next_steps: list[str]
    preventive_guidance: list[str]
    image_key: str
    reference_source: str


class NutrientDeficiencyResponse(BaseModel):
    id: uuid.UUID
    code: str
    nutrient_symbol: str
    name: str
    mobility_class: str
    short_description: str
    primary_leaf_zone: str
    symptoms: list[str]
    causes: list[str]
    recommended_next_steps: list[str]
    preventive_guidance: list[str]
    image_key: str
    reference_source: str


class AlternativeConditionItem(BaseModel):
    name: str
    category: str
    note: str


class CandidatePrediction(AlternativeConditionItem):
    label: str
    crop: str
    score_percent: float = Field(ge=0, le=100)


class CropDoctorReportResponse(BaseModel):
    id: uuid.UUID
    scan_id: uuid.UUID
    image_endpoint: str
    image_width: int | None
    image_height: int | None
    mime_type: str | None
    plant_type: str | None
    affected_part: str | None
    symptom_description: str | None
    condition_code: str
    condition_name: str
    condition_category: str
    alternative_conditions: list[CandidatePrediction | AlternativeConditionItem]
    confidence_score: float | None
    is_illustrative_score: bool
    severity: str | None
    visible_symptoms: list[str]
    possible_causes: list[str]
    recommended_next_steps: list[str]
    preventive_guidance: list[str]
    analysis_mode: str
    analysis_method: str
    model_version: str | None
    data_source: str
    disclaimer: str
    is_saved: bool
    user_notes: str | None
    created_at: datetime


class SaveReportRequest(BaseModel):
    report_id: uuid.UUID
    user_notes: str | None = Field(default=None, max_length=1500)
