"""Saved scenario snapshots linked to owned analyses."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
revision = "9b32cf08d317"
down_revision = "7cd26ab90145"
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("analysis_scenarios",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("analysis_id", UUID(as_uuid=True), sa.ForeignKey("field_analyses.id", ondelete="CASCADE"), nullable=False),
        sa.Column("conditions", JSONB(), nullable=False),
        sa.Column("report", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("analysis_id", "conditions", name="uq_scenario_plan"))
    op.create_index("ix_analysis_scenarios_analysis_id", "analysis_scenarios", ["analysis_id"])

def downgrade():
    op.drop_table("analysis_scenarios")
