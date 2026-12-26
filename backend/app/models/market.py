"""Smart Market. Coordinates represent an approximate public pickup area."""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
from geoalchemy2 import Geography
from app.database.base import Base


class Listing(Base):
    __tablename__ = "market_listings"
    id = sa.Column(UUID(as_uuid=True), primary_key=True)
    seller_id = sa.Column(
        UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id = sa.Column(UUID(as_uuid=True), sa.ForeignKey("crops.id"), nullable=False, index=True)
    quantity_kg = sa.Column(sa.Numeric(12, 2), nullable=False)
    price_kg = sa.Column(sa.Numeric(12, 2), nullable=False)
    area = sa.Column(sa.String(100), nullable=False)
    location = sa.Column(Geography("POINT", srid=4326, spatial_index=False), nullable=False)
    description = sa.Column(sa.String(800), nullable=False)
    quality = sa.Column(sa.String(60), nullable=False)
    harvest = sa.Column(sa.Date)
    delivery = sa.Column(sa.Boolean, nullable=False)
    status = sa.Column(sa.String(12), nullable=False, server_default="active")
    photos = sa.orm.deferred(sa.Column(JSONB, nullable=False))
    thumbnail = sa.Column(sa.Text)
    created_at = sa.Column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
    __table_args__ = (
        sa.Index("ix_market_location", "location", postgresql_using="gist"),
        sa.Index("ix_market_status_created", "status", "created_at"),
        sa.CheckConstraint("quantity_kg > 0 AND price_kg > 0", name="positive_market"),
        sa.CheckConstraint("status IN ('active','sold','removed')", name="market_state"),
    )


class Bookmark(Base):
    __tablename__ = "market_saved"
    buyer_id = sa.Column(
        UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    listing_id = sa.Column(
        UUID(as_uuid=True),
        sa.ForeignKey("market_listings.id", ondelete="CASCADE"),
        primary_key=True,
    )


class Report(Base):
    __tablename__ = "market_reports"
    listing_id = sa.Column(
        UUID(as_uuid=True),
        sa.ForeignKey("market_listings.id", ondelete="CASCADE"),
        primary_key=True,
    )
    buyer_id = sa.Column(
        UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    reason = sa.Column(sa.String(300), nullable=False)
    created_at = sa.Column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
