# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Shared MySQL test database fixtures."""

from collections.abc import Iterator

import pytest
from sqlalchemy import Engine, create_engine

from app.core.config import Settings


@pytest.fixture(scope="session")
def db_engine() -> Iterator[Engine]:
    """Connect to the separately provisioned test database."""
    database_url = Settings().database_url_test
    if not database_url:
        pytest.fail("DATABASE_URL_TEST must point to a dedicated MySQL test database")

    test_engine = create_engine(
        database_url, pool_pre_ping=True, pool_size=2, pool_recycle=280
    )
    try:
        yield test_engine
    finally:
        test_engine.dispose()
