from datetime import datetime
from typing import Any
import uuid

from pydantic import BaseModel, Field


class GeoJSONPolygonRequest(BaseModel):
    geometry: dict[str, Any] = Field(description="GeoJSON Polygon in [longitude, latitude] coordinate order")


class FieldCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    farm_name: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    province: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    current_crop: str | None = Field(default=None, max_length=80)
    irrigation_method: str | None = Field(default=None, max_length=60)
    land_management_type: str | None = Field(default=None, max_length=60)
    geometry: dict[str, Any]
    analysis_id: uuid.UUID | None = None


class FieldUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    farm_name: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    province: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    current_crop: str | None = Field(default=None, max_length=80)
    irrigation_method: str | None = Field(default=None, max_length=60)
    land_management_type: str | None = Field(default=None, max_length=60)
    status: str | None = Field(default=None, pattern="^(active|archived)$")


class BoundaryVersionCreateRequest(BaseModel):
    geometry: dict[str, Any]
    change_note: str | None = Field(default=None, max_length=255)


class ParcelVersionResponse(BaseModel):
    id: uuid.UUID
    version_number: int
    is_current: bool
    geometry: dict[str, Any]
    area_sqm: float
    area_hectares: float
    area_acres: float
    area_kanals: float
    area_marlas: float
    perimeter_m: float
    vertex_count: int
    centroid_lat: float
    centroid_lng: float
    bbox: list[float]
    segment_lengths_m: list[float]
    change_note: str | None
    created_at: datetime


class FieldResponse(BaseModel):
    id: uuid.UUID
    name: str
    farm_name: str | None
    description: str | None
    province: str | None
    district: str | None
    current_crop: str | None
    irrigation_method: str | None
    land_management_type: str | None
    status: str
    analysis_status: str
    current_version_number: int
    latest_boundary: ParcelVersionResponse | None = None
    last_analysis_at: datetime | None = None
    land_summary: str | None = None
    created_at: datetime
    updated_at: datetime
