"""One revision-checked layout per garden."""
from alembic import op
revision='c8aa3127eb61'
down_revision='b4815a90df62'
branch_labels=depends_on=None

def upgrade():
    op.execute("""CREATE TABLE garden_layouts (
        garden_id uuid PRIMARY KEY REFERENCES gardens(id) ON DELETE CASCADE,
        revision uuid NOT NULL, spec jsonb NOT NULL, result jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
    )""")

def downgrade():
    op.drop_table('garden_layouts')
