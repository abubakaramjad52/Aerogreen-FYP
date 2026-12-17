import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PlantDisease(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "plant_diseases"

    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    pathogen_type: Mapped[str] = mapped_column(String(40), nullable=False)
    scientific_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    short_description: Mapped[str] = mapped_column(Text, nullable=False)
    affected_crops: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    affected_parts: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    symptoms: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    causes: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    recommended_next_steps: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    preventive_guidance: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    image_key: Mapped[str] = mapped_column(String(80), default="early_blight", nullable=False)
    reference_source: Mapped[str] = mapped_column(String(255), nullable=False)

    __table_args__ = (
        CheckConstraint(
            "pathogen_type IN ('fungal', 'oomycete', 'bacterial', 'viral', 'soilborne_fungal')",
            name="disease_pathogen_valid",
        ),
    )


class NutrientDeficiency(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "nutrient_deficiencies"

    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    nutrient_symbol: Mapped[str] = mapped_column(String(12), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    mobility_class: Mapped[str] = mapped_column(String(40), nullable=False)
    short_description: Mapped[str] = mapped_column(Text, nullable=False)
    primary_leaf_zone: Mapped[str] = mapped_column(String(100), nullable=False)
    symptoms: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    causes: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    recommended_next_steps: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    preventive_guidance: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    image_key: Mapped[str] = mapped_column(String(80), default="nitrogen_deficiency", nullable=False)
    reference_source: Mapped[str] = mapped_column(String(255), nullable=False)

    __table_args__ = (
        CheckConstraint(
            "mobility_class IN ('mobile', 'immobile', 'partially_mobile')",
            name="deficiency_mobility_valid",
        ),
    )


class CropDoctorScan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crop_doctor_scans"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Private generated file key on server storage (never served publicly without owner auth).
    image_storage_key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(40), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    image_width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_height: Mapped[int | None] = mapped_column(Integer, nullable=True)

    plant_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    affected_part: Mapped[str | None] = mapped_column(String(40), nullable=True)
    symptom_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    analysis_mode: Mapped[str] = mapped_column(String(30), default="demonstration", nullable=False)
    demo_scenario: Mapped[str | None] = mapped_column(String(60), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="completed", nullable=False)

    __table_args__ = (
        CheckConstraint(
            "affected_part IS NULL OR affected_part IN ('Leaf', 'Stem', 'Fruit', 'Flower', 'Whole Plant')",
            name="scan_affected_part_valid",
        ),
        CheckConstraint(
            "analysis_mode IN ('demonstration', 'ml_model')",
            name="scan_analysis_mode_valid",
        ),
        CheckConstraint("file_size_bytes > 0", name="scan_file_size_positive"),
    )

    reports = relationship("CropDoctorReport", back_populates="scan", cascade="all, delete-orphan")


class CropDoctorReport(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "crop_doctor_reports"

    scan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("crop_doctor_scans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    plant_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    affected_part: Mapped[str | None] = mapped_column(String(40), nullable=True)
    condition_code: Mapped[str] = mapped_column(String(60), nullable=False)
    condition_name: Mapped[str] = mapped_column(String(140), nullable=False)
    condition_category: Mapped[str] = mapped_column(String(60), nullable=False)

    alternative_conditions: Mapped[list[dict]] = mapped_column(JSONB, default=list, nullable=False)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_illustrative_score: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    severity: Mapped[str | None] = mapped_column(String(40), nullable=True)

    visible_symptoms: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    possible_causes: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    recommended_next_steps: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    preventive_guidance: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)

    analysis_mode: Mapped[str] = mapped_column(String(30), default="demonstration", nullable=False)
    analysis_method: Mapped[str] = mapped_column(String(160), nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(60), nullable=True)
    data_source: Mapped[str] = mapped_column(String(200), nullable=False)
    disclaimer: Mapped[str] = mapped_column(Text, nullable=False)
    is_saved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    user_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint(
            "confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 100)",
            name="report_confidence_bounds",
        ),
        CheckConstraint(
            "analysis_mode IN ('demonstration', 'ml_model')",
            name="report_analysis_mode_valid",
        ),
        Index("ix_crop_doctor_reports_user_created", "user_id", "created_at"),
    )

    scan = relationship("CropDoctorScan", back_populates="reports")
