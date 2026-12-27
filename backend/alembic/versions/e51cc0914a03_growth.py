"""Garden planting cycles and private observations independent of layout revisions."""

from alembic import op

revision = "e51cc0914a03"
down_revision = "a740ba8f3004"
branch_labels = depends_on = None


def upgrade():
    op.execute("""CREATE TABLE garden_plantings(
        id uuid PRIMARY KEY, garden_id uuid NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
        crop varchar(60) NOT NULL, variety varchar(80) NOT NULL,
        start_day date NOT NULL, start_kind text NOT NULL CHECK(start_kind IN ('seed','transplant')),
        min_days int, max_days int, version int NOT NULL DEFAULT 1,
        finished date, created_at timestamptz NOT NULL DEFAULT now(),
        CHECK((min_days IS NULL AND max_days IS NULL) OR
              (min_days IS NOT NULL AND max_days IS NOT NULL AND min_days BETWEEN 1 AND 1095 AND max_days BETWEEN min_days AND 1095)),
        CHECK(finished IS NULL OR finished>=start_day)
    )""")
    op.execute(
        "CREATE INDEX ix_planting_garden ON garden_plantings(garden_id,finished,start_day DESC)"
    )
    op.execute("""CREATE TABLE garden_growth_entries(
        id uuid PRIMARY KEY, planting_id uuid NOT NULL REFERENCES garden_plantings(id) ON DELETE CASCADE,
        observed date NOT NULL, stage text NOT NULL, height numeric(7,2), note varchar(600) NOT NULL,
        photo bytea, created_at timestamptz NOT NULL DEFAULT now(),
        CHECK(height IS NULL OR height BETWEEN 0 AND 10000), UNIQUE(planting_id,observed)
    )""")


def downgrade():
    op.drop_table("garden_growth_entries")
    op.drop_table("garden_plantings")
