# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Staff accounts used for authenticated CMS access."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, Enum, String, Uuid, text
from sqlalchemy.dialects.mysql import DATETIME
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class User(IdMixin, TimestampMixin, Base):
    """A staff user with an admin or editor role."""

    __tablename__ = "users"

    public_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True, native_uuid=False),
        default=uuid4,
        nullable=False,
        unique=True,
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        Enum("admin", "editor", name="user_role"), nullable=False
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("1")
    )
    last_login_at: Mapped[datetime | None] = mapped_column(DATETIME(fsp=6))
