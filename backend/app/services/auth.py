# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Password verification and signed access tokens."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from fastapi import HTTPException
from pwdlib import PasswordHash

from app.core.config import Settings

password_hasher = PasswordHash.recommended()


def secret_value(settings: Settings) -> str:
    if settings.jwt_secret is None or len(settings.jwt_secret.get_secret_value()) < 32:
        raise HTTPException(status_code=503, detail="Authentication is not configured")
    return settings.jwt_secret.get_secret_value()


def create_access_token(user_id: UUID, settings: Settings) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": str(user_id),
            "iat": now,
            "exp": now + timedelta(minutes=settings.jwt_expires_minutes),
        },
        secret_value(settings),
        algorithm="HS256",
    )
