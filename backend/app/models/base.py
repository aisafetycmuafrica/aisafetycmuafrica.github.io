# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Declarative base and reusable database model mixins."""

from datetime import datetime

from sqlalchemy import Enum, FetchedValue, String, func, text
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Base class for all ORM models."""


class IdMixin:
    """Add an unsigned, auto-incrementing 64-bit primary key."""

    id: Mapped[int] = mapped_column(
        mysql.BIGINT(unsigned=True), primary_key=True, autoincrement=True
    )


class TimestampMixin:
    """Add UTC timestamps with microsecond precision."""

    created_at: Mapped[datetime] = mapped_column(
        mysql.DATETIME(fsp=6),
        nullable=False,
        server_default=func.current_timestamp(6),
    )
    updated_at: Mapped[datetime] = mapped_column(
        mysql.DATETIME(fsp=6),
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)"),
        server_onupdate=FetchedValue(),
    )


class SlugMixin:
    """Add a required unique URL slug."""

    slug: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)


class PublishableMixin:
    """Add draft/published state and its publication timestamp."""

    status: Mapped[str] = mapped_column(
        Enum("draft", "published", name="publish_status"),
        nullable=False,
        default="draft",
        server_default="draft",
    )
    published_at: Mapped[datetime | None] = mapped_column(
        mysql.DATETIME(fsp=6), nullable=True
    )
