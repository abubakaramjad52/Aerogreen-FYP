import sqlalchemy as sa
from app.database.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.operations import Notification

sa.Index("ix_notice_link", Notification.related_entity_type, Notification.related_entity_id)


class Announcement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "admin_announcements"
    author_id = sa.Column(sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"))
    kind = sa.Column(sa.String(20), nullable=False)
    audience = sa.Column(sa.String(24), nullable=False)
    recipient_id = sa.Column(sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"))
    title = sa.Column(sa.String(120), nullable=False)
    message = sa.Column(sa.Text, nullable=False)
    eta = sa.Column(sa.DateTime(timezone=True))
    state = sa.Column(sa.String(15), nullable=False)
