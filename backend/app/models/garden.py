import sqlalchemy as sa
from app.database.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Garden(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "gardens"
    owner_id = sa.Column(sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = sa.Column(sa.String(80), nullable=False)
    name_key = sa.Column(sa.Text, nullable=False)
    space_type = sa.Column(sa.String(20), nullable=False)
    unit = sa.Column(sa.String(2), nullable=False)
    length = sa.Column(sa.Numeric(9, 3), nullable=False)
    width = sa.Column(sa.Numeric(9, 3), nullable=False)
    sunlight = sa.Column(sa.Numeric(4, 2), nullable=False)
    water = sa.Column(sa.String(12), nullable=False)
    method = sa.Column(sa.String(20), nullable=False)
    preference = sa.Column(sa.String(20), nullable=False)
    experience = sa.Column(sa.String(20), nullable=False)
    location = sa.Column(sa.String(120), nullable=False)
    latitude = sa.Column(sa.Numeric(9, 6))
    longitude = sa.Column(sa.Numeric(9, 6))
    notes = sa.Column(sa.String(600), nullable=False)
    version = sa.Column(sa.Integer, nullable=False, default=1)
    __table_args__ = (
        sa.UniqueConstraint("owner_id", "name_key", name="uq_gardens_owner_name"),
        sa.Index("ix_gardens_owner_updated", "owner_id", "updated_at", "id"),
        sa.CheckConstraint(
            "length>0 AND width>0 AND sunlight BETWEEN 0 AND 24 AND version>0", name="metrics"
        ),
        sa.CheckConstraint("unit IN ('ft','m')", name="unit"),
        sa.CheckConstraint(
            "(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)",
            name="coordinates",
        ),
    )
