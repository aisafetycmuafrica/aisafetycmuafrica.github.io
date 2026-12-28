# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Authentication and staff administration integration tests."""

from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from hmac import digest
from uuid import UUID, uuid4

import jwt
import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import Engine, delete, text, update
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app import cli
from app.core.config import Settings
from app.core.db import get_db
from app.main import create_app
from app.models.login_attempt import LoginAttempt
from app.models.user import User
from app.services.auth import password_hasher
from app.services.r2 import get_r2

SECRET = "test-only-signing-key-not-for-production-12345"
PASSWORD = "a secure test password"


@pytest.fixture
def auth_context(db_engine: Engine) -> Iterator[tuple[TestClient, Session]]:
    connection = db_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    app = create_app()
    app.state.settings = Settings(
        database_url="mysql+pymysql://unused",
        jwt_secret=SecretStr(SECRET),
        jwt_expires_minutes=60,
    )
    app.dependency_overrides[get_db] = lambda: session
    try:
        with TestClient(app) as client:
            yield client, session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


def make_user(db: Session, email: str, role: str, active: bool = True) -> User:
    user = User(
        email=email,
        full_name="Test User",
        role=role,
        is_active=active,
        password_hash=password_hasher.hash(PASSWORD),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def login(client: TestClient, email: str, password: str = PASSWORD):
    return client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )


def test_login_me_and_change_password(auth_context: tuple[TestClient, Session]) -> None:
    client, db = auth_context
    user = make_user(db, "editor@example.com", "editor")
    response = login(client, "editor@example.com")
    assert response.status_code == 200
    body = response.json()
    assert body["expires_in"] == 3600
    assert body["token_type"] == "bearer"
    assert "password" not in str(body)
    assert UUID(body["user"]["id"]) == user.public_id
    assert jwt.decode(body["access_token"], SECRET, algorithms=["HS256"])["sub"] == str(
        user.public_id
    )
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    assert (
        client.get("/api/v1/auth/me", headers=headers).json()["email"]
        == "editor@example.com"
    )
    assert (
        client.post(
            "/api/v1/auth/change-password",
            headers=headers,
            json={"current_password": "wrong", "new_password": "a different password"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/change-password",
            headers=headers,
            json={"current_password": PASSWORD, "new_password": "a different password"},
        ).status_code
        == 204
    )
    assert login(client, "editor@example.com").status_code == 401
    assert (
        login(client, "editor@example.com", "a different password").status_code == 200
    )


def test_invalid_inactive_and_expired_credentials(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    user = make_user(db, "inactive@example.com", "editor", active=False)
    active_user = make_user(db, "active@example.com", "editor")
    assert login(client, user.email).status_code == 401
    assert login(client, user.email, "wrong").status_code == 401
    assert login(client, "missing@example.com").status_code == 401
    assert client.get("/api/v1/auth/me").status_code == 401
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": str(user.public_id),
            "iat": now - timedelta(minutes=2),
            "exp": now - timedelta(minutes=1),
        },
        SECRET,
        algorithm="HS256",
    )
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
        ).status_code
        == 401
    )
    old_token = jwt.encode(
        {"sub": str(active_user.id), "iat": now, "exp": now + timedelta(minutes=1)},
        SECRET,
        algorithm="HS256",
    )
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {old_token}"}
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": "Bearer invalid"}
        ).status_code
        == 401
    )
    token = jwt.encode(
        {"sub": "9" * 50, "iat": now, "exp": now + timedelta(minutes=1)},
        SECRET,
        algorithm="HS256",
    )
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
        ).status_code
        == 401
    )


def test_admin_user_management_and_role_guard(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    admin = make_user(db, "admin@example.com", "admin")
    editor = make_user(db, "editor@example.com", "editor")
    admin_token = login(client, admin.email).json()["access_token"]
    editor_token = login(client, "editor@example.com").json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}
    assert (
        client.get(
            "/api/v1/admin/users", headers={"Authorization": f"Bearer {editor_token}"}
        ).status_code
        == 403
    )
    payload = {
        "email": "new@example.com",
        "full_name": "New Editor",
        "password": PASSWORD,
        "role": "editor",
    }
    response = client.post("/api/v1/admin/users", headers=headers, json=payload)
    assert response.status_code == 201
    assert "password" not in str(response.json())
    new_id = response.json()["id"]
    assert UUID(new_id).version == 4
    assert new_id not in {str(admin.public_id), str(editor.public_id)}
    assert (
        client.post("/api/v1/admin/users", headers=headers, json=payload).status_code
        == 409
    )
    page = client.get("/api/v1/admin/users?limit=1", headers=headers).json()
    assert page["total"] == 3
    assert UUID(page["items"][0]["id"]) == admin.public_id
    assert (
        client.patch(
            f"/api/v1/admin/users/{new_id}", headers=headers, json={"role": "admin"}
        ).json()["role"]
        == "admin"
    )
    assert (
        client.delete(
            f"/api/v1/admin/users/{admin.public_id}", headers=headers
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin.public_id}",
            headers=headers,
            json={"role": "editor"},
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{new_id}", headers=headers, json={"role": None}
        ).status_code
        == 422
    )
    assert (
        client.delete(f"/api/v1/admin/users/{new_id}", headers=headers).status_code
        == 204
    )
    assert login(client, "new@example.com").status_code == 401
    assert (
        client.delete(
            f"/api/v1/admin/users/{editor.public_id}", headers=headers
        ).status_code
        == 204
    )
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {editor_token}"}
        ).status_code
        == 401
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{uuid4()}", headers=headers, json={"role": "editor"}
        ).status_code
        == 404
    )
    assert (
        client.patch(
            "/api/v1/admin/users/999999", headers=headers, json={"role": "editor"}
        ).status_code
        == 422
    )


def test_missing_signing_secret_does_not_issue_token(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    make_user(db, "admin@example.com", "admin")
    client.app.state.settings.jwt_secret = None
    assert login(client, "admin@example.com").status_code == 503


def test_media_upload_registration_and_deletion(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    admin = make_user(db, "media-admin@example.com", "admin")
    editor = make_user(db, "media-editor@example.com", "editor")
    admin_token = login(client, admin.email).json()["access_token"]
    editor_token = login(client, editor.email).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    editor_headers = {"Authorization": f"Bearer {editor_token}"}

    class FakeStorage:
        deleted: list[str] = []

        def presign_put(self, key: str, content_type: str) -> str:
            return "https://example.test/upload"

        def public_url(self, key: str) -> str:
            return "https://example.test/" + key

        def head(self, key: str) -> dict:
            return {"ContentType": "image/png", "ContentLength": 10, "ETag": '"test"'}

        def publish(self, key: str, etag: str, content_type: str) -> None:
            assert etag == '"test"'
            assert content_type == "image/png"

        def delete(self, key: str) -> None:
            self.deleted.append(key)

    storage = FakeStorage()
    client.app.dependency_overrides[get_r2] = lambda: storage
    presign = client.post(
        "/api/v1/admin/media/presign",
        headers=editor_headers,
        json={"filename": "image.png", "content_type": "image/png", "size": 10},
    )
    assert presign.status_code == 200
    key = presign.json()["key"]
    assert (
        client.post(
            "/api/v1/admin/media", headers=editor_headers, json={"key": key}
        ).status_code
        == 422
    )
    created = client.post(
        "/api/v1/admin/media",
        headers=editor_headers,
        json={"key": key, "alt_text": "An image"},
    )
    assert created.status_code == 201
    assert (
        client.post(
            "/api/v1/admin/media",
            headers=editor_headers,
            json={"key": key, "alt_text": "An image"},
        ).status_code
        == 409
    )
    media_id = created.json()["id"]
    assert created.json()["uploaded_by_id"] == str(editor.public_id)
    page = client.get("/api/v1/admin/media", headers=editor_headers).json()
    assert page["total"] == 1
    assert page["items"][0]["uploaded_by_id"] == str(editor.public_id)
    assert (
        client.patch(
            f"/api/v1/admin/media/{media_id}",
            headers=editor_headers,
            json={"alt_text": "Updated"},
        ).json()["alt_text"]
        == "Updated"
    )
    assert (
        client.delete(
            f"/api/v1/admin/media/{media_id}", headers=editor_headers
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/admin/media/{media_id}", headers=admin_headers
        ).status_code
        == 204
    )
    assert storage.deleted == [key]
    for data in (
        {"filename": "x", "content_type": "application/pdf", "size": 1},
        {"filename": "x", "content_type": "image/png", "size": 5 * 1024 * 1024 + 1},
    ):
        assert (
            client.post(
                "/api/v1/admin/media/presign", headers=editor_headers, json=data
            ).status_code
            == 422
        )


def test_media_rejects_oversized_staged_object(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    editor = make_user(db, "oversized@example.com", "editor")
    token = login(client, editor.email).json()["access_token"]

    class FakeStorage:
        def head(self, key: str) -> dict:
            return {"ContentType": "image/png", "ContentLength": 5 * 1024 * 1024 + 1}

    client.app.dependency_overrides[get_r2] = lambda: FakeStorage()
    response = client.post(
        "/api/v1/admin/media",
        headers={"Authorization": f"Bearer {token}"},
        json={"key": f"uploads/2026/12/{'a' * 32}.png", "alt_text": "Test"},
    )
    assert response.status_code == 422


def test_media_deleted_uploader_returns_null(
    auth_context: tuple[TestClient, Session],
) -> None:
    from app.models.media import Media

    client, db = auth_context
    editor = make_user(db, "no-uploader@example.com", "editor")
    uploader = make_user(db, "deleted-uploader@example.com", "editor")
    media = Media(
        key="uploads/2026/12/" + "c" * 32 + ".png",
        url="https://media.example.test/test.png",
        content_type="image/png",
        size_bytes=10,
        alt_text="test",
        uploaded_by_id=uploader.id,
    )
    db.add(media)
    db.commit()
    db.delete(uploader)
    db.commit()
    db.expire_all()
    token = login(client, editor.email).json()["access_token"]
    response = client.get(
        "/api/v1/admin/media", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["items"][0]["uploaded_by_id"] is None


def test_changed_staged_object_is_not_registered(
    auth_context: tuple[TestClient, Session],
) -> None:
    from app.models.media import Media

    client, db = auth_context
    editor = make_user(db, "changed@example.com", "editor")
    token = login(client, editor.email).json()["access_token"]
    key = f"uploads/2026/12/{'b' * 32}.png"

    class FakeStorage:
        def head(self, key: str) -> dict:
            return {"ContentType": "image/png", "ContentLength": 10, "ETag": '"old"'}

        def public_url(self, key: str) -> str:
            return "https://example.test/" + key

        def publish(self, key: str, etag: str, content_type: str) -> None:
            raise ClientError(
                {
                    "Error": {"Code": "PreconditionFailed"},
                    "ResponseMetadata": {"HTTPStatusCode": 412},
                },
                "CopyObject",
            )

    client.app.dependency_overrides[get_r2] = lambda: FakeStorage()
    response = client.post(
        "/api/v1/admin/media",
        headers={"Authorization": f"Bearer {token}"},
        json={"key": key, "alt_text": "Test"},
    )
    assert response.status_code == 409
    assert db.query(Media).filter(Media.key == key).first() is None


@pytest.fixture
def media_reference_table(db_engine: Engine) -> Iterator[None]:
    with db_engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE test_media_reference ("
                "id INT PRIMARY KEY, media_id BIGINT UNSIGNED, "
                "FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE SET NULL)"
            )
        )
    try:
        yield
    finally:
        with db_engine.begin() as connection:
            connection.execute(text("DROP TABLE test_media_reference"))


def test_referenced_media_is_not_deleted(
    media_reference_table: None, auth_context: tuple[TestClient, Session]
) -> None:
    from app.models.media import Media

    client, db = auth_context
    admin = make_user(db, "reference-admin@example.com", "admin")
    token = login(client, admin.email).json()["access_token"]
    media = Media(
        key="uploads/2026/12/" + "a" * 32 + ".png",
        url="https://media.example.test/test.png",
        content_type="image/png",
        size_bytes=10,
        alt_text="test",
    )
    db.add(media)
    db.flush()
    db.execute(
        text("INSERT INTO test_media_reference (id, media_id) VALUES (1, :media_id)"),
        {"media_id": media.id},
    )
    db.commit()
    deleted = []

    class FakeStorage:
        def delete(self, key: str) -> None:
            deleted.append(key)

    client.app.dependency_overrides[get_r2] = lambda: FakeStorage()
    result = client.delete(
        f"/api/v1/admin/media/{media.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert result.status_code == 409
    assert deleted == []


def rate_limit_key(email: str) -> bytes:
    return digest(SECRET.encode(), f"login-rate-limit:{email}".encode(), sha256)


def test_login_rate_limit_counts_success_and_unknown_accounts(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    make_user(db, "limited@example.com", "editor")
    for _ in range(5):
        assert login(client, "limited@example.com").status_code == 200
    response = login(client, "LIMITED@example.com")
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"
    assert 1 <= int(response.headers["retry-after"]) <= 900
    for _ in range(5):
        assert login(client, "unknown@example.com").status_code == 401
    assert login(client, "unknown@example.com").status_code == 429
    assert login(client, "other@example.com").status_code == 401

    db.execute(
        update(LoginAttempt)
        .where(LoginAttempt.account_key == rate_limit_key("limited@example.com"))
        .values(window_start=datetime.now(timezone.utc) - timedelta(minutes=16))
    )
    db.commit()
    assert login(client, "limited@example.com").status_code == 200


def test_login_rate_limit_fails_closed_when_database_unavailable(
    auth_context: tuple[TestClient, Session], monkeypatch: pytest.MonkeyPatch
) -> None:
    client, db = auth_context

    def fail(*args, **kwargs):
        raise OperationalError("query", {}, Exception("unavailable"))

    monkeypatch.setattr(db, "execute", fail)
    response = login(client, "unknown@example.com")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_login_rate_limit_is_atomic_across_sessions(db_engine: Engine) -> None:
    email = f"parallel-{uuid4().hex}@example.com"
    expired_email = f"expired-{uuid4().hex}@example.com"
    with Session(db_engine) as session:
        session.add(
            LoginAttempt(
                account_key=rate_limit_key(expired_email),
                window_start=datetime.now(timezone.utc) - timedelta(minutes=16),
                attempts=5,
            )
        )
        session.commit()
    app = create_app()
    app.state.settings = Settings(
        database_url="mysql+pymysql://unused",
        jwt_secret=SecretStr(SECRET),
    )

    def test_db() -> Iterator[Session]:
        with Session(db_engine) as session:
            yield session

    app.dependency_overrides[get_db] = test_db

    def attempt(_: int) -> int:
        with TestClient(app) as client:
            return login(client, email).status_code

    try:
        with ThreadPoolExecutor(max_workers=8) as executor:
            statuses = list(executor.map(attempt, range(8)))
        assert statuses.count(401) == 5
        assert statuses.count(429) == 3
    finally:
        with Session(db_engine) as session:
            session.execute(
                delete(LoginAttempt).where(
                    LoginAttempt.account_key.in_(
                        [rate_limit_key(email), rate_limit_key(expired_email)]
                    )
                )
            )
            session.commit()


def test_create_admin_cli_hashes_password(
    db_engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    connection = db_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    monkeypatch.setattr(cli, "SessionLocal", lambda: session)
    monkeypatch.setattr(cli.getpass, "getpass", lambda prompt: PASSWORD)
    try:
        cli.create_admin("cli@example.com", "CLI Admin")
        with Session(bind=connection) as reader:
            from sqlalchemy import select

            user = reader.scalar(select(User).where(User.email == "cli@example.com"))
            assert user is not None
            assert user.role == "admin"
            assert user.password_hash != PASSWORD
            assert password_hasher.verify(PASSWORD, user.password_hash)
    finally:
        transaction.rollback()
        connection.close()


def test_cli_validation_does_not_expose_password(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli.getpass, "getpass", lambda prompt: "short")
    monkeypatch.setattr(
        "sys.argv",
        ["app.cli", "create-admin", "--email", "admin@example.com", "--name", "Admin"],
    )
    with pytest.raises(SystemExit) as exc:
        cli.main()
    assert exc.value.code == 1
    assert "short" not in capsys.readouterr().err
