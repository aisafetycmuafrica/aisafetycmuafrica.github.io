# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Login and account endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request, Response
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    LoginResponse,
    UserRead,
)
from app.services.auth import create_access_token, password_hasher
from app.services.login_rate_limit import check_login_rate_limit

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest, request: Request, db: DbSession) -> LoginResponse:
    email = data.email.lower()
    check_login_rate_limit(db, email, request.app.state.settings)
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not password_hasher.verify(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user.public_id, request.app.state.settings)
    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(user)
    return LoginResponse(
        access_token=token,
        expires_in=request.app.state.settings.jwt_expires_minutes * 60,
        user=UserRead.model_validate(user),
    )


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser) -> User:
    return user


@router.post("/change-password", status_code=204)
def change_password(
    data: ChangePasswordRequest, user: CurrentUser, db: DbSession
) -> Response:
    if not password_hasher.verify(data.current_password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user.password_hash = password_hasher.hash(data.new_password)
    db.commit()
    return Response(status_code=204)
