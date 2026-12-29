# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Organization, team, and program integration tests."""

from collections.abc import Iterator
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import Engine, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.db import get_db
from app.main import create_app
from app.models.media import Media
from app.models.user import User

SECRET = "test-only-signing-key-not-for-production-12345"


@pytest.fixture
def api(db_engine: Engine) -> Iterator[tuple[TestClient, Session, dict, dict]]:
    connection = db_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    app = create_app()
    app.state.settings = Settings(
        database_url="mysql+pymysql://unused", jwt_secret=SecretStr(SECRET)
    )
    app.dependency_overrides[get_db] = lambda: session
    headers = []
    for role in ("admin", "editor"):
        user = User(
            email=f"{role}@example.com",
            full_name="Test User",
            role=role,
            password_hash="not-used",
        )
        session.add(user)
        session.flush()
        token = jwt.encode(
            {
                "sub": str(user.public_id),
                "iat": datetime.now(timezone.utc),
                "exp": datetime.now(timezone.utc) + timedelta(hours=1),
            },
            SECRET,
            algorithm="HS256",
        )
        headers.append({"Authorization": f"Bearer {token}"})
    try:
        with TestClient(app) as client:
            yield client, session, headers[0], headers[1]
    finally:
        session.close()
        transaction.rollback()
        connection.close()


def create_media(session: Session) -> Media:
    record = Media(
        key="test-image",
        url="https://media.example.com/test.png",
        alt_text="Example",
        content_type="image/png",
        size_bytes=10,
    )
    session.add(record)
    session.flush()
    return record


def test_organization_singleton_roles_and_social_links(api) -> None:
    client, db, admin, editor = api
    response = client.get("/api/v1/organization")
    assert response.status_code == 200
    assert response.json()["id"] == 1
    savepoint = db.begin_nested()
    try:
        with pytest.raises(OperationalError) as error:
            db.execute(
                text(
                    "INSERT INTO organization_profile "
                    "(id, name, full_name, tagline, mission, about, contact_email, "
                    "location, seo_description) VALUES "
                    "(2, 'x', 'x', '', '', '', '', '', '')"
                )
            )
        assert error.value.orig.args[0] == 3819
    finally:
        savepoint.rollback()
    image = create_media(db)
    payload = {
        "name": "ASICA",
        "full_name": "AI Safety Initiative",
        "tagline": "Research",
        "mission": "Mission",
        "about": "About",
        "contact_email": "contact@example.com",
        "location": "Kigali",
        "seo_description": "Description",
        "logo_media_id": image.id,
        "social_links": [
            {
                "platform": "github",
                "url": "https://github.com/example",
                "sort_order": 2,
            },
            {"platform": "website", "url": "https://example.com", "sort_order": 1},
        ],
    }
    assert client.put("/api/v1/admin/organization", json=payload).status_code == 401
    assert (
        client.put(
            "/api/v1/admin/organization", json=payload, headers=editor
        ).status_code
        == 403
    )
    response = client.put("/api/v1/admin/organization", json=payload, headers=admin)
    assert response.status_code == 200
    assert response.json()["logo"]["id"] == image.id
    assert [item["platform"] for item in response.json()["social_links"]] == [
        "website",
        "github",
    ]
    payload["social_links"] = []
    assert (
        client.put("/api/v1/admin/organization", json=payload, headers=admin).json()[
            "social_links"
        ]
        == []
    )
    assert client.delete("/api/v1/admin/organization", headers=admin).status_code == 405
    payload["logo_media_id"] = 999999
    assert (
        client.put(
            "/api/v1/admin/organization", json=payload, headers=admin
        ).status_code
        == 422
    )
    payload["logo_media_id"] = None
    payload["contact_email"] = "not-an-email"
    assert (
        client.put(
            "/api/v1/admin/organization", json=payload, headers=admin
        ).status_code
        == 422
    )


def test_team_crud_visibility_reordering_and_roles(api) -> None:
    client, db, admin, editor = api
    image = create_media(db)
    path = "/api/v1/admin/team"
    payload = {
        "name": "Visible",
        "role": "Lead",
        "group": "core",
        "photo_media_id": image.id,
    }
    assert client.post(path, json=payload).status_code == 401
    response = client.post(path, json=payload, headers=editor)
    assert response.status_code == 201
    member = response.json()
    assert member["photo"]["id"] == image.id
    hidden = client.post(
        path, json={**payload, "name": "Hidden", "is_visible": False}, headers=editor
    ).json()
    public = client.get("/api/v1/team").json()
    assert [item["name"] for item in public["core"]] == ["Visible"]
    assert client.get(path, headers=editor).json()["total"] == 2
    assert (
        client.get(f"{path}/{hidden['id']}", headers=editor).json()["name"] == "Hidden"
    )
    updated = client.patch(
        f"{path}/{hidden['id']}", json={"is_visible": True}, headers=editor
    )
    assert updated.status_code == 200
    order = [{"id": hidden["id"], "sort_order": -1}]
    assert (
        client.patch(f"{path}/reorder", json=order, headers=editor).status_code == 204
    )
    assert client.get("/api/v1/team").json()["core"][0]["name"] == "Hidden"
    assert (
        client.patch(f"{path}/reorder", json=order * 2, headers=editor).status_code
        == 422
    )
    assert (
        client.patch(
            f"{path}/reorder", json=[{"id": 999999, "sort_order": 0}], headers=editor
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"{path}/reorder",
            json=[
                {"id": hidden["id"], "sort_order": 10},
                {"id": 999999, "sort_order": 0},
            ],
            headers=editor,
        ).status_code
        == 404
    )
    assert client.get("/api/v1/team").json()["core"][0]["name"] == "Hidden"
    assert (
        client.patch(
            f"{path}/{hidden['id']}", json={"sort_order": 2**31}, headers=editor
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"{path}/{member['id']}", json={"name": None}, headers=editor
        ).status_code
        == 422
    )
    assert client.delete(f"{path}/{member['id']}", headers=editor).status_code == 403
    assert client.delete(f"{path}/{member['id']}", headers=admin).status_code == 204
    assert client.get(f"{path}/{member['id']}", headers=editor).status_code == 404


def test_program_crud_publishing_slugs_and_roles(api) -> None:
    client, db, admin, editor = api
    image = create_media(db)
    path = "/api/v1/admin/programs"
    payload = {
        "title": "Safety Fundamentals",
        "level": "Fundamentals",
        "status_label": "Open",
        "status_tone": "open",
        "summary": "Introduction",
        "body": "Contents",
        "cover_media_id": image.id,
    }
    first = client.post(path, json=payload, headers=editor)
    assert first.status_code == 201
    data = first.json()
    assert data["slug"] == "safety-fundamentals"
    assert data["cover"]["id"] == image.id
    second = client.post(path, json=payload, headers=editor).json()
    assert second["slug"] == "safety-fundamentals-2"
    assert (
        client.post(
            path, json={**payload, "slug": data["slug"]}, headers=editor
        ).status_code
        == 409
    )
    assert client.get("/api/v1/programs").json()["total"] == 0
    assert client.get(f"/api/v1/programs/{data['slug']}").status_code == 404
    published = client.post(f"{path}/{data['id']}/publish", headers=editor).json()
    assert published["status"] == "published"
    assert published["published_at"] is not None
    assert client.get("/api/v1/programs").json()["total"] == 1
    assert client.get(f"/api/v1/programs/{data['slug']}").status_code == 200
    assert (
        client.patch(
            f"{path}/{data['id']}", json={"slug": second["slug"]}, headers=editor
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"{path}/{data['id']}", json={"title": "Updated"}, headers=editor
        ).json()["title"]
        == "Updated"
    )
    assert (
        client.post(f"{path}/{data['id']}/unpublish", headers=editor).json()["status"]
        == "draft"
    )
    assert client.get("/api/v1/programs").json()["total"] == 0
    assert (
        client.post(f"{path}/{data['id']}/publish", headers=editor).json()[
            "published_at"
        ]
        == published["published_at"]
    )
    assert client.delete(f"{path}/{data['id']}", headers=editor).status_code == 403
    assert client.delete(f"{path}/{data['id']}", headers=admin).status_code == 204
    assert client.get(f"{path}/{data['id']}", headers=editor).status_code == 404


def test_openapi_contains_examples(api) -> None:
    client, _, _, _ = api
    spec = client.get("/openapi.json").json()
    assert "/api/v1/organization" in spec["paths"]
    assert "/api/v1/admin/programs/{program_id}/publish" in spec["paths"]
    assert spec["components"]["schemas"]["ProgramCreate"]["examples"]
