"""Admin account archive, foreground presence and announcements."""

from alembic import op
import sqlalchemy as sa

revision = "c304a76eed17"
down_revision = "a3b760d8e241"
branch_labels = depends_on = None


def upgrade():
    op.add_column("users", sa.Column("archived_at", sa.DateTime(timezone=True)))
    op.add_column("user_sessions", sa.Column("last_seen_at", sa.DateTime(timezone=True)))
    op.create_table(
        "admin_announcements",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("audience", sa.String(24), nullable=False),
        sa.Column("recipient_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("eta", sa.DateTime(timezone=True)),
        sa.Column("state", sa.String(15), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notice_link", "notifications", ["related_entity_type", "related_entity_id"])


def downgrade():
    op.drop_index("ix_notice_link", table_name="notifications")
    op.drop_table("admin_announcements")
    op.drop_column("user_sessions", "last_seen_at")
    op.drop_column("users", "archived_at")
