"""Additional vegetable guides, indexed history and per-layout forecast advisories."""

from alembic import op

revision = "f6aee9712201"
down_revision = "e51cc0914a03"
branch_labels = depends_on = None


def upgrade():
    op.execute(
        "CREATE INDEX garden_water_archive ON garden_water_checks(garden_id,local_day DESC,updated_at DESC,revision)"
    )
    op.execute(
        """INSERT INTO garden_plant_rules
    (code,name,season,min_sun,low_f,high_f,spacing_inches,note,reviewed_on) VALUES
    ('carrot','Carrot','cool',6,60,80,3,'Direct sow into loose soil with enough depth for the variety.',CURRENT_DATE),
    ('radish','Radish','cool',6,60,80,3,'Small spring varieties only. Thin seedlings early.',CURRENT_DATE),
    ('beet','Beet','cool',6,60,80,6,'Thin seedlings to allow space for roots.',CURRENT_DATE),
    ('turnip','Turnip','cool',6,60,80,6,'Allow room for the mature root. Check variety spacing.',CURRENT_DATE)"""
    )
    op.execute(
        "CREATE INDEX garden_log_recent ON garden_water_checks(garden_id,crop,local_day DESC,updated_at DESC)"
    )
    op.execute("""CREATE TABLE garden_advisories(
      garden_id uuid REFERENCES gardens(id) ON DELETE CASCADE,
      layout_id uuid NOT NULL, crop text NOT NULL, forecast jsonb NOT NULL,
      PRIMARY KEY(garden_id,crop))""")


def downgrade():
    op.execute("DROP INDEX garden_water_archive")
    op.drop_table("garden_advisories")
    op.execute("DROP INDEX garden_log_recent")
    op.execute(
        "DELETE FROM garden_plant_rules WHERE code IN ('carrot','radish','beet','turnip')"
    )
