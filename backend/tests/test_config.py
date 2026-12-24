# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Tests for settings and the Vercel application entry point."""

from pathlib import Path

import pytest

from api.index import app as vercel_app
from app.core.config import Settings
from app.main import app


def test_settings_load_dotenv_and_prioritize_environment(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The environment overrides dotenv values and empty secrets remain unset."""
    env_file = tmp_path / ".env"
    env_file.write_text(
        "DATABASE_URL=mysql+pymysql://user:pass@localhost/asica\n"
        "CORS_ORIGINS=http://file.example\n"
        "JWT_SECRET=\n"
        "JWT_EXPIRES_MINUTES=45\n",
        encoding="utf-8",
    )
    monkeypatch.delenv("JWT_SECRET", raising=False)
    monkeypatch.delenv("JWT_EXPIRES_MINUTES", raising=False)
    monkeypatch.setenv("CORS_ORIGINS", " http://one.example, ,http://two.example ")
    settings = Settings(_env_file=env_file)
    assert settings.cors_origin_list == ["http://one.example", "http://two.example"]
    assert settings.jwt_secret is None
    assert settings.jwt_expires_minutes == 45


def test_vercel_entry_exposes_the_application() -> None:
    """The Vercel handler imports the same app as the local server."""
    assert vercel_app is app
