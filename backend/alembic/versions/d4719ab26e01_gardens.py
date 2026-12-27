"""Owner-scoped rectangular garden profiles. Preserve original dimensions."""

from alembic import op

revision = "d4719ab26e01"
down_revision = "c304a76eed17"
branch_labels = depends_on = None


def upgrade():
    op.execute("""CREATE TABLE gardens (
        id uuid PRIMARY KEY,
        owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name varchar(80) NOT NULL, name_key text NOT NULL, space_type varchar(20) NOT NULL,
        unit varchar(2) NOT NULL, length numeric(9,3) NOT NULL, width numeric(9,3) NOT NULL,
        sunlight numeric(4,2) NOT NULL, water varchar(12) NOT NULL, method varchar(20) NOT NULL,
        preference varchar(20) NOT NULL, experience varchar(20) NOT NULL, location varchar(120) NOT NULL,
        latitude numeric(9,6), longitude numeric(9,6), notes varchar(600) NOT NULL, version integer NOT NULL,
        created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
        CONSTRAINT uq_gardens_owner_name UNIQUE (owner_id,name_key),
        CONSTRAINT ck_gardens_metrics CHECK(length>0 AND width>0 AND sunlight BETWEEN 0 AND 24 AND version>0),
        CONSTRAINT ck_gardens_unit CHECK(unit IN ('ft','m')),
        CONSTRAINT ck_gardens_coordinates CHECK((latitude IS NULL AND longitude IS NULL) OR
          (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
    )""")
    op.create_index("ix_gardens_owner_updated", "gardens", ["owner_id", "updated_at", "id"])


def downgrade():
    op.drop_table("gardens")
