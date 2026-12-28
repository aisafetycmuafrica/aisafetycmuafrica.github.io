# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Media library records."""

from uuid import UUID

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.mysql import BIGINT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, IdMixin, TimestampMixin
from app.models.user import User


class Media(IdMixin, TimestampMixin, Base):
    """A registered object in the media bucket."""

    __tablename__ = "media"

    key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    content_type: Mapped[str] = mapped_column(String(80), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    width: Mapped[int | None] = mapped_column(Integer)
    height: Mapped[int | None] = mapped_column(Integer)
    alt_text: Mapped[str] = mapped_column(String(255), nullable=False)
    uploaded_by_id: Mapped[int | None] = mapped_column(
        BIGINT(unsigned=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    uploader: Mapped[User | None] = relationship(lazy="selectin")

    @property
    def uploaded_by_public_id(self) -> UUID | None:
        return self.uploader.public_id if self.uploader is not None else None
