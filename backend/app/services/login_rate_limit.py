# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""MySQL-backed fixed-window login attempt limiting."""

import hashlib
import hmac
import logging
import math

from fastapi import HTTPException
from sqlalchemy import bindparam, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.services.auth import secret_value

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 5


def check_login_rate_limit(db: Session, email: str, settings: Settings) -> None:
    """Count every attempt atomically across API instances; fail closed on DB errors."""
    secret = secret_value(settings).encode("utf-8")
    account_key = hmac.new(
        secret, f"login-rate-limit:{email}".encode("utf-8"), hashlib.sha256
    ).digest()
    try:
        expired_keys = (
            db.execute(
                text(
                    "SELECT account_key FROM login_attempts "
                    "WHERE window_start <= UTC_TIMESTAMP(6) - INTERVAL 15 MINUTE "
                    "ORDER BY window_start LIMIT 100"
                )
            )
            .scalars()
            .all()
        )
        if expired_keys:
            db.execute(
                text(
                    "DELETE FROM login_attempts WHERE account_key IN :expired_keys "
                    "AND window_start <= UTC_TIMESTAMP(6) - INTERVAL 15 MINUTE"
                ).bindparams(bindparam("expired_keys", expanding=True)),
                {"expired_keys": expired_keys},
            )
        db.commit()
        db.execute(
            text(
                "INSERT INTO login_attempts (account_key, window_start, attempts) "
                "VALUES (:account_key, UTC_TIMESTAMP(6), 1) "
                "ON DUPLICATE KEY UPDATE "
                "attempts = IF(window_start <= UTC_TIMESTAMP(6) - INTERVAL 15 MINUTE, "
                "1, LEAST(attempts + 1, 6)), "
                "window_start = IF(window_start <= "
                "UTC_TIMESTAMP(6) - INTERVAL 15 MINUTE, "
                "UTC_TIMESTAMP(6), window_start)"
            ),
            {"account_key": account_key},
        )
        attempts, remaining_microseconds = db.execute(
            text(
                "SELECT attempts, TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), "
                "window_start + INTERVAL 15 MINUTE) "
                "FROM login_attempts WHERE account_key = :account_key"
            ),
            {"account_key": account_key},
        ).one()
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Login rate-limit storage failed")
        raise HTTPException(
            status_code=503, detail="Authentication temporarily unavailable"
        ) from exc

    if attempts > MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts",
            headers={
                "Retry-After": str(max(1, math.ceil(remaining_microseconds / 1e6)))
            },
        )
