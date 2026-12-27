"""Seed transparent outdoor vegetable screening rules. No personal data."""
from alembic import op

revision = 'b4815a90df62'
down_revision = 'd4719ab26e01'
branch_labels = depends_on = None


def upgrade():
    op.execute("""CREATE TABLE garden_plant_rules (
        code text PRIMARY KEY, name text NOT NULL, season text NOT NULL CHECK(season IN ('cool','warm')),
        min_sun int NOT NULL CHECK (min_sun BETWEEN 1 AND 24),
        low_f int NOT NULL, high_f int NOT NULL CHECK(high_f > low_f),
        spacing_inches int NOT NULL CHECK(spacing_inches>0),
        note text NOT NULL, reviewed_on date NOT NULL,
        enabled boolean NOT NULL DEFAULT true
    )""")
    # CSU Vegetable Planting Guide tables 1 and 2 (upper spacing where a range is given).
    # UMD Planning Your Vegetable Garden and Gardening 101. See bundle for URLs.
    op.execute("""INSERT INTO garden_plant_rules
    (code,name,season,min_sun,low_f,high_f,spacing_inches,note,reviewed_on) VALUES
    ('lettuce','Leaf lettuce','cool',3,60,80,9,'Use leaf varieties. Heat can reduce quality.','2026-12-27'),
    ('spinach','Spinach','cool',3,60,80,6,'Warm spells can trigger early flowering.','2026-12-27'),
    ('bean','Snap bean','warm',6,70,95,6,'Check soil warmth before direct sowing.','2026-12-27'),
    ('pepper','Pepper','warm',6,70,95,18,'Check that nights are warm before transplanting.','2026-12-27'),
    ('eggplant','Eggplant','warm',6,70,95,24,'Protect transplants from cool winds.','2026-12-27'),
    ('tomato','Tomato','warm',6,70,95,24,'Spacing assumes a trellis. Check support and cultivar.','2026-12-27'),
    ('cucumber','Cucumber','warm',6,70,95,36,'Spacing assumes vines without a trellis.','2026-12-27'),
    ('squash','Summer squash','warm',6,70,95,48,'Allow room for full leaf spread.','2026-12-27')""")


def downgrade():
    op.drop_table('garden_plant_rules')
