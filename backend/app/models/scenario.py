from datetime import datetime, timezone
import uuid
from sqlalchemy import DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.database.base import Base, UUIDPrimaryKeyMixin

class Scenario(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "analysis_scenarios"
    analysis_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("field_analyses.id", ondelete="CASCADE"), index=True)
    conditions: Mapped[dict] = mapped_column(JSONB)
    report: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (UniqueConstraint("analysis_id", "conditions", name="uq_scenario_plan"),)
