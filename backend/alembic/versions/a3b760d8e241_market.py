"""Smart Market with public approximate pickup points."""

from alembic import op

revision = "a3b760d8e241"
down_revision = "9b32cf08d317"
branch_labels = depends_on = None


def upgrade():
    op.execute("""CREATE TABLE market_listings (
        id uuid PRIMARY KEY,
        seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        crop_id uuid NOT NULL REFERENCES crops(id),
        quantity_kg numeric(12,2) NOT NULL, price_kg numeric(12,2) NOT NULL,
        area varchar(100) NOT NULL, location geography(Point,4326) NOT NULL,
        description varchar(800) NOT NULL, quality varchar(60) NOT NULL,
        harvest date, delivery boolean NOT NULL,
        status varchar(12) NOT NULL DEFAULT 'active',
        photos jsonb NOT NULL, thumbnail text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT ck_market_listings_positive_market CHECK(quantity_kg>0 AND price_kg>0),
        CONSTRAINT ck_market_listings_market_state CHECK(status IN ('active','sold','removed'))
    )""")
    op.execute("CREATE INDEX ix_market_location ON market_listings USING GIST(location)")
    for col in ("seller_id", "crop_id"):
        op.create_index("ix_market_listings_" + col, "market_listings", [col])
    op.create_index("ix_market_status_created", "market_listings", ["status", "created_at"])
    op.execute("""CREATE TABLE market_saved (
        buyer_id uuid REFERENCES users(id) ON DELETE CASCADE,
        listing_id uuid REFERENCES market_listings(id) ON DELETE CASCADE,
        PRIMARY KEY(buyer_id, listing_id))""")
    op.execute("""CREATE TABLE market_reports (
        listing_id uuid REFERENCES market_listings(id) ON DELETE CASCADE,
        buyer_id uuid REFERENCES users(id) ON DELETE CASCADE,
        reason varchar(300) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(listing_id,buyer_id))""")


def downgrade():
    for table in ("market_reports", "market_saved", "market_listings"):
        op.drop_table(table)
