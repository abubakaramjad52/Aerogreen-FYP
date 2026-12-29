"""Care sheets and private scan follow-ups."""

from alembic import op
import sqlalchemy as sa
from pathlib import Path
import json

revision = "4da731ca1001"
down_revision = "f6aee9712201"
branch_labels = None
depends_on = None


def upgrade():
    g = op.create_table(
        "doctor_guides",
        sa.Column("code", sa.String(64), primary_key=True),
        sa.Column("crop", sa.String(80), nullable=False),
        sa.Column("draft", sa.JSON(), nullable=False),
        sa.Column("live", sa.JSON()),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("checked", sa.String(32)),
        sa.Column("origin", sa.String(40)),
    )
    data = json.loads(
        (Path(__file__).resolve().parents[2] / "app/data/doctor4.json").read_text()
    )
    for row in data:
        code = row.pop("code")
        crop = row.pop("crop")
        op.get_bind().execute(
            g.insert().values(
                code=code,
                crop=crop,
                draft=row,
                live=row,
                version=1,
                checked="2026-12-28",
                origin="Source review",
            )
        )
    op.create_table(
        "doctor_plans",
        sa.Column(
            "report",
            sa.Uuid(),
            sa.ForeignKey("crop_doctor_reports.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "owner",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("note", sa.String(800), nullable=False),
        sa.Column("due", sa.DateTime(timezone=True)),
        sa.Column("notified", sa.Boolean(), nullable=False),
        sa.Column("done", sa.Boolean(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("saved", sa.JSON()),
        sa.Column(
            "follow",
            sa.Uuid(),
            sa.ForeignKey("crop_doctor_reports.id", ondelete="SET NULL"),
        ),
    )
    op.create_index("doctor_plans_owner", "doctor_plans", ["owner", "done", "due"])
    op.create_index(
        "doctor_plans_due",
        "doctor_plans",
        ["due"],
        postgresql_where=sa.text("not done and not notified"),
    )
    op.create_index("doctor_plans_follow", "doctor_plans", ["follow"])


def downgrade():
    op.drop_table("doctor_plans")
    op.drop_table("doctor_guides")
