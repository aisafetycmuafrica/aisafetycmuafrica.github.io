# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Authentication and staff administration integration tests."""

from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from hmac import digest
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import Engine, delete, update
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app import cli
from app.core.config import Settings
from app.core.db import get_db
from app.main import create_app
from app.models.login_attempt import LoginAttempt
from app.models.user import User
from app.services.auth import password_hasher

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
    make_user(db, "editor@example.com", "editor")
    response = login(client, "editor@example.com")
    assert response.status_code == 200
    body = response.json()
    assert body["expires_in"] == 3600
    assert body["token_type"] == "bearer"
    assert "password" not in str(body)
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
    assert login(client, user.email).status_code == 401
    assert login(client, user.email, "wrong").status_code == 401
    assert login(client, "missing@example.com").status_code == 401
    assert client.get("/api/v1/auth/me").status_code == 401
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": str(user.id),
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
    assert (
        client.post("/api/v1/admin/users", headers=headers, json=payload).status_code
        == 409
    )
    assert (
        client.get("/api/v1/admin/users?limit=1", headers=headers).json()["total"] == 3
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{new_id}", headers=headers, json={"role": "admin"}
        ).json()["role"]
        == "admin"
    )
    assert (
        client.delete(f"/api/v1/admin/users/{admin.id}", headers=headers).status_code
        == 400
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin.id}",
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
        client.delete(f"/api/v1/admin/users/{editor.id}", headers=headers).status_code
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
            "/api/v1/admin/users/999999", headers=headers, json={"role": "editor"}
        ).status_code
        == 404
    )


def test_missing_signing_secret_does_not_issue_token(
    auth_context: tuple[TestClient, Session],
) -> None:
    client, db = auth_context
    make_user(db, "admin@example.com", "admin")
    client.app.state.settings.jwt_secret = None
    assert login(client, "admin@example.com").status_code == 503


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
