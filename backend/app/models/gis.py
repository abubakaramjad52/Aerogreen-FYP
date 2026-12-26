from datetime import datetime
import uuid

from geoalchemy2 import Geometry
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Farm(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "farms"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    province: Mapped[str | None] = mapped_column(String(80), nullable=True)
    district: Mapped[str | None] = mapped_column(String(80), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    parcels = relationship("Parcel", back_populates="farm", cascade="all, delete-orphan")


class Parcel(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "parcels"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    farm_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("farms.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    farm_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    province: Mapped[str | None] = mapped_column(String(80), nullable=True)
    district: Mapped[str | None] = mapped_column(String(80), nullable=True)
    current_crop: Mapped[str | None] = mapped_column(String(80), nullable=True)
    irrigation_method: Mapped[str | None] = mapped_column(String(60), nullable=True)
    land_management_type: Mapped[str | None] = mapped_column(String(60), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="active", nullable=False)
    analysis_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    current_version_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    __table_args__ = (
        CheckConstraint("status IN ('active', 'archived')", name="parcel_status_valid"),
        CheckConstraint(
            "analysis_status IN ('pending', 'running', 'completed', 'partial', 'unavailable', 'failed')",
            name="parcel_analysis_status_valid",
        ),
        CheckConstraint("current_version_number >= 1", name="parcel_version_positive"),
    )

    farm = relationship("Farm", back_populates="parcels")
    versions = relationship(
        "ParcelVersion",
        back_populates="parcel",
        cascade="all, delete-orphan",
        order_by="ParcelVersion.version_number.desc()",
    )
    analyses = relationship("FieldAnalysis", back_populates="parcel")


class ParcelVersion(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "parcel_versions"

    parcel_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("parcels.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    is_current: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    # Authoritative WGS84 polygon stored in PostGIS with a GiST spatial index.
    geom = mapped_column(
        Geometry(geometry_type="POLYGON", srid=4326, spatial_index=True),
        nullable=False,
    )
    area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    area_hectares: Mapped[float] = mapped_column(Float, nullable=False)
    area_acres: Mapped[float] = mapped_column(Float, nullable=False)
    area_kanals: Mapped[float] = mapped_column(Float, nullable=False)
    area_marlas: Mapped[float] = mapped_column(Float, nullable=False)
    perimeter_m: Mapped[float] = mapped_column(Float, nullable=False)
    vertex_count: Mapped[int] = mapped_column(Integer, nullable=False)
    centroid_lat: Mapped[float] = mapped_column(Float, nullable=False)
    centroid_lng: Mapped[float] = mapped_column(Float, nullable=False)
    bbox_json: Mapped[list[float]] = mapped_column(JSONB, nullable=False)
    segment_lengths_m: Mapped[list[float]] = mapped_column(JSONB, nullable=False)
    change_note: Mapped[str | None] = mapped_column(String(255), nullable=True)

    __table_args__ = (
        UniqueConstraint("parcel_id", "version_number", name="uq_parcel_version_num"),
        CheckConstraint("area_sqm > 0", name="area_positive"),
        CheckConstraint("perimeter_m > 0", name="perimeter_positive"),
        CheckConstraint("vertex_count >= 3", name="vertex_count_min_3"),
    )

    parcel = relationship("Parcel", back_populates="versions")


class FieldAnalysis(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "field_analyses"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parcel_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("parcels.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    parcel_version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("parcel_versions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    input_geom = mapped_column(
        Geometry(geometry_type="POLYGON", srid=4326, spatial_index=True),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    stage_status: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    crop_conditions: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), nullable=True)
    geometry_metrics: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    constructed_area_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    built_up_percentage: Mapped[float | None] = mapped_column(Float, nullable=True)
    built_up_area_sqm: Mapped[float | None] = mapped_column(Float, nullable=True)
    constructed_warning_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_demonstration_data: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    data_quality: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('queued', 'running', 'completed', 'partial', 'unavailable', 'failed')",
            name="analysis_status_valid",
        ),
        Index("ix_field_analyses_user_created", "user_id", "created_at"),
    )

    parcel = relationship("Parcel", back_populates="analyses")
    land_cover_results = relationship("LandCoverResult", back_populates="analysis", cascade="all, delete-orphan")
    environmental_observations = relationship(
        "EnvironmentalObservation", back_populates="analysis", cascade="all, delete-orphan"
    )
    crop_suitability_results = relationship(
        "CropSuitabilityResult", back_populates="analysis", cascade="all, delete-orphan"
    )


class LandCoverResult(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "land_cover_results"

    analysis_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("field_analyses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    percentage: Mapped[float] = mapped_column(Float, nullable=False)
    area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    source_dataset: Mapped[str] = mapped_column(String(160), nullable=False)
    dataset_date: Mapped[str | None] = mapped_column(String(60), nullable=True)
    spatial_resolution_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    valid_coverage_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_demonstration: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    __table_args__ = (
        CheckConstraint("percentage >= 0 AND percentage <= 100", name="lc_percentage_bounds"),
        CheckConstraint("area_sqm >= 0", name="lc_area_non_negative"),
    )

    analysis = relationship("FieldAnalysis", back_populates="land_cover_results")


class EnvironmentalObservation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "environmental_observations"

    analysis_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("field_analyses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parameter_key: Mapped[str] = mapped_column(String(60), nullable=False)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    value_numeric: Mapped[float | None] = mapped_column(Float, nullable=True)
    value_text: Mapped[str | None] = mapped_column(String(120), nullable=True)
    unit: Mapped[str | None] = mapped_column(String(30), nullable=True)
    depth_interval: Mapped[str | None] = mapped_column(String(30), nullable=True)
    observation_type: Mapped[str] = mapped_column(String(40), nullable=False)
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    reference_period: Mapped[str | None] = mapped_column(String(80), nullable=True)
    limitations: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "observation_type IN ('satellite_derived', 'modelled_estimate', 'laboratory_measurement', 'user_provided', 'weather_observation', 'unavailable')",
            name="env_obs_type_valid",
        ),
    )

    analysis = relationship("FieldAnalysis", back_populates="environmental_observations")
