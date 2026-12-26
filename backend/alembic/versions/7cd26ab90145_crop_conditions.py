"""Preserve optional farmer inputs on each run, including background jobs."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "7cd26ab90145"
down_revision = "2bb7e3081bd0"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("field_analyses", sa.Column("crop_conditions", JSONB(none_as_null=True), nullable=True))

def downgrade():
    op.drop_column("field_analyses", "crop_conditions")
