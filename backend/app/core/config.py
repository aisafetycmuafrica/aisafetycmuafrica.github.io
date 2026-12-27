# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Application settings loaded from the environment."""

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configure the API and retain settings for upcoming CMS features."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    database_url: str
    database_url_test: str | None = None
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    jwt_secret: SecretStr | None = None
    jwt_expires_minutes: int = Field(default=60, gt=0)
    r2_account_id: str | None = None
    r2_access_key_id: SecretStr | None = None
    r2_secret_access_key: SecretStr | None = None
    r2_bucket: str | None = None
    r2_staging_bucket: str | None = None
    r2_public_base_url: str | None = None
    turnstile_secret_key: SecretStr | None = None
    resend_api_key: SecretStr | None = None
    contact_notify_email: str | None = None

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse the comma-separated CORS origin list."""
        return [
            origin.strip() for origin in self.cors_origins.split(",") if origin.strip()
        ]
