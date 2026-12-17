from datetime import date
import uuid

from sqlalchemy import (
    CheckConstraint,
    Date,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Crop(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crops"

    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name_en: Mapped[str] = mapped_column(String(80), nullable=False)
    name_ur: Mapped[str | None] = mapped_column(String(80), nullable=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    growing_season: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    requirements = relationship("CropRequirement", back_populates="crop", cascade="all, delete-orphan")


class CropRequirement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crop_requirements"

    crop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("crops.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    temp_min_c: Mapped[float] = mapped_column(Float, nullable=False)
    temp_opt_min_c: Mapped[float] = mapped_column(Float, nullable=False)
    temp_opt_max_c: Mapped[float] = mapped_column(Float, nullable=False)
    temp_max_c: Mapped[float] = mapped_column(Float, nullable=False)

    ph_min: Mapped[float] = mapped_column(Float, nullable=False)
    ph_opt_min: Mapped[float] = mapped_column(Float, nullable=False)
    ph_opt_max: Mapped[float] = mapped_column(Float, nullable=False)
    ph_max: Mapped[float] = mapped_column(Float, nullable=False)

    suitable_soil_textures: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    rainfall_min_mm: Mapped[float] = mapped_column(Float, nullable=False)
    rainfall_max_mm: Mapped[float] = mapped_column(Float, nullable=False)
    water_requirement: Mapped[str] = mapped_column(String(40), nullable=False)
    drainage_requirement: Mapped[str] = mapped_column(String(60), nullable=False)
    max_slope_deg: Mapped[float] = mapped_column(Float, nullable=False)

    growing_season: Mapped[str] = mapped_column(String(60), nullable=False)
    regional_applicability: Mapped[str] = mapped_column(String(160), nullable=False)
    reference_source: Mapped[str] = mapped_column(String(255), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(30), default="1.0.0", nullable=False)

    crop = relationship("Crop", back_populates="requirements")


class CropSuitabilityResult(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crop_suitability_results"

    analysis_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("field_analyses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("crops.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    crop_name: Mapped[str] = mapped_column(String(80), nullable=False)
    suitability_category: Mapped[str] = mapped_column(String(30), nullable=False)
    preliminary_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    reasoning: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_factors: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    limiting_factors: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    missing_information: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    recommended_next_assessment: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_sources: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    rule_version: Mapped[str] = mapped_column(String(30), default="1.0.0", nullable=False)

    __table_args__ = (
        CheckConstraint(
            "suitability_category IN ('Suitable', 'Moderately Suitable', 'Unsuitable', 'Insufficient Data')",
            name="suitability_category_valid",
        ),
        CheckConstraint(
            "preliminary_score IS NULL OR (preliminary_score >= 0 AND preliminary_score <= 100)",
            name="suitability_score_bounds",
        ),
    )

    analysis = relationship("FieldAnalysis", back_populates="crop_suitability_results")
    crop = relationship("Crop")


class CropSeason(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crop_seasons"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parcel_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("parcels.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("crops.id", ondelete="SET NULL"),
        nullable=True,
    )
    crop_name: Mapped[str] = mapped_column(String(80), nullable=False)
    season_name: Mapped[str] = mapped_column(String(100), nullable=False)
    sowing_date: Mapped[date] = mapped_column(Date, nullable=False)
    expected_harvest_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="active", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint("status IN ('planned', 'active', 'completed', 'cancelled')", name="season_status_valid"),
        CheckConstraint(
            "expected_harvest_date IS NULL OR expected_harvest_date >= sowing_date",
            name="harvest_after_sowing",
        ),
    )

    parcel = relationship("Parcel")
    crop = relationship("Crop")
