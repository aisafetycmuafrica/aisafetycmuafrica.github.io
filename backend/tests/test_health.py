# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for the API health endpoint."""

from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.exc import OperationalError

from app.main import app


def test_health_checks_database(db_engine: Engine) -> None:
    """A working database returns the documented health response."""
    with patch.object(app.state, "engine", db_engine), TestClient(app) as client:
        response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok"}


def test_api_documentation_is_available() -> None:
    """The local application exposes its interactive documentation."""
    with TestClient(app) as client:
        response = client.get("/docs")
    assert response.status_code == 200


def test_health_reports_database_failure() -> None:
    """A failed database connection must not report a healthy service."""
    with (
        patch.object(
            app.state.engine,
            "connect",
            side_effect=OperationalError("SELECT 1", {}, Exception("unavailable")),
        ),
        TestClient(app) as client,
    ):
        response = client.get("/api/v1/health")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_health_allows_configured_frontend_origin() -> None:
    """Local frontend requests receive the configured CORS response."""
    with TestClient(app) as client:
        response = client.options(
            "/api/v1/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
