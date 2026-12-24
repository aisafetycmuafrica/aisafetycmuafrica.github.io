# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for the request-scoped database session dependency."""

from collections.abc import Generator

import pytest

from app.core import db


def test_get_db_closes_session_after_dependency_finishes(monkeypatch) -> None:
    class SessionStub:
        closed = False

        def close(self) -> None:
            self.closed = True

    session = SessionStub()
    monkeypatch.setattr(db, "SessionLocal", lambda: session)

    dependency: Generator = db.get_db()
    assert next(dependency) is session
    with pytest.raises(StopIteration):
        next(dependency)

    assert session.closed
