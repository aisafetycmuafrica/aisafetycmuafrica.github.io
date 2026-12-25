# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Shared fixed-window login attempt counters."""

from datetime import datetime

from sqlalchemy import Index
from sqlalchemy.dialects.mysql import BINARY, DATETIME, INTEGER
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class LoginAttempt(Base):
    """Track a keyed account identifier without storing its email address."""

    __tablename__ = "login_attempts"
    __table_args__ = (Index("ix_login_attempts_window_start", "window_start"),)

    account_key: Mapped[bytes] = mapped_column(BINARY(32), primary_key=True)
    window_start: Mapped[datetime] = mapped_column(DATETIME(fsp=6), nullable=False)
    attempts: Mapped[int] = mapped_column(INTEGER(unsigned=True), nullable=False)
