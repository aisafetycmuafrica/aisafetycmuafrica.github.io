# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for the API error envelope."""

from collections.abc import Iterator

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def client() -> Iterator[TestClient]:
    """Create isolated test routes for the global exception handlers."""
    app = create_app()

    @app.get("/test/items/{item_id}")
    def item(item_id: int) -> dict[str, int]:
        return {"id": item_id}

    @app.get("/test/unauthorized")
    def unauthorized() -> None:
        raise HTTPException(
            status_code=401,
            detail="Login required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    @app.get("/test/failure")
    def failure() -> None:
        raise RuntimeError("private internal details")

    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.state.engine.dispose()


def test_unknown_route_returns_standard_not_found(client: TestClient) -> None:
    """Unknown routes return the documented not-found error."""
    response = client.get("/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "not_found", "message": "Not Found", "details": None}
    }


def test_validation_error_excludes_submitted_value(client: TestClient) -> None:
    """Invalid input returns field details without reflecting the input."""
    response = client.get("/test/items/private-value")
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert error["details"][0]["loc"] == ["path", "item_id"]
    assert "private-value" not in response.text


def test_http_exception_preserves_headers(client: TestClient) -> None:
    """HTTP exceptions use the standard shape and keep important headers."""
    response = client.get("/test/unauthorized")
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {
        "error": {"code": "unauthorized", "message": "Login required", "details": None}
    }


def test_unexpected_error_does_not_expose_details(client: TestClient) -> None:
    """Unexpected errors are reported without revealing internal details."""
    response = client.get("/test/failure")
    assert response.status_code == 500
    assert response.json() == {
        "error": {
            "code": "internal_error",
            "message": "Internal server error",
            "details": None,
        }
    }
    assert "private internal details" not in response.text
