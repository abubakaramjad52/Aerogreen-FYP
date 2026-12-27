"""One current check per layout, plant and local date."""

from alembic import op

revision = "a740ba8f3004"
down_revision = "c8aa3127eb61"
branch_labels = depends_on = None


def upgrade():
    op.execute("""CREATE TABLE garden_water_checks (
        garden_id uuid NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
        layout_id uuid NOT NULL, crop varchar(60) NOT NULL, local_day date NOT NULL,
        stage varchar(12) NOT NULL, moisture varchar(12) NOT NULL, watered boolean NOT NULL,
        revision uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(garden_id,layout_id,crop,local_day)
    )""")


def downgrade():
    op.drop_table("garden_water_checks")
