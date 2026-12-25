# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""MySQL integration tests for shared ORM model mixins."""

import time
from datetime import datetime

from sqlalchemy import Engine, String
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from app.models.base import (
    IdMixin,
    PublishableMixin,
    SlugMixin,
    TimestampMixin,
)


class FixtureBase(DeclarativeBase):
    pass


class MixinTestRecord(
    IdMixin, TimestampMixin, SlugMixin, PublishableMixin, FixtureBase
):
    __tablename__ = "test_mixin_records"

    name: Mapped[str] = mapped_column(String(80), nullable=False)


def test_mysql_mixin_defaults_and_update_timestamp(db_engine: Engine) -> None:
    table = MixinTestRecord.__table__
    table.create(db_engine, checkfirst=False)
    try:
        with Session(db_engine) as session:
            record = MixinTestRecord(name="Initial", slug="initial")
            session.add(record)
            session.commit()
            session.refresh(record)

            assert record.id > 0
            assert record.status == "draft"
            assert record.published_at is None
            assert isinstance(record.created_at, datetime)
            assert isinstance(record.updated_at, datetime)

            original_updated_at = record.updated_at
            time.sleep(0.01)
            record.name = "Updated"
            session.commit()
            session.refresh(record)

            assert record.updated_at > original_updated_at
    finally:
        table.drop(db_engine)
