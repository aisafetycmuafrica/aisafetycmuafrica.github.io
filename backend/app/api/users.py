# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Administrator-only staff account management."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.api.deps import DbSession, require_role
from app.models.user import User
from app.schemas.auth import UserCreate, UserPage, UserRead, UserUpdate
from app.services.auth import password_hasher

router = APIRouter(prefix="/admin/users", tags=["users"])
Admin = Annotated[User, Depends(require_role("admin"))]
UserId = Annotated[int, Path(ge=1, le=2**64 - 1)]


def find_user(db: DbSession, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("", response_model=UserPage)
def list_users(
    admin: Admin,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
) -> UserPage:
    total = db.scalar(select(func.count()).select_from(User)) or 0
    users = db.scalars(
        select(User).order_by(User.id).offset((page - 1) * limit).limit(limit)
    )
    return UserPage(
        items=[UserRead.model_validate(user) for user in users],
        page=page,
        limit=limit,
        total=total,
    )


@router.post("", response_model=UserRead, status_code=201)
def create_user(data: UserCreate, admin: Admin, db: DbSession) -> User:
    user = User(
        email=data.email.lower(),
        full_name=data.full_name.strip(),
        role=data.role,
        password_hash=password_hasher.hash(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if (
            db.scalar(select(User.id).where(User.email == data.email.lower()))
            is not None
        ):
            raise HTTPException(status_code=409, detail="Email already exists") from exc
        raise
    db.refresh(user)
    return user


@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: UserId, data: UserUpdate, admin: Admin, db: DbSession) -> User:
    user = find_user(db, user_id)
    changes = data.model_dump(exclude_unset=True)
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Fields cannot be null")
    if user.id == admin.id and (
        changes.get("is_active") is False or changes.get("role") == "editor"
    ):
        raise HTTPException(
            status_code=400, detail="Cannot deactivate or demote yourself"
        )
    for field, value in changes.items():
        setattr(user, field, value.strip() if field == "full_name" else value)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
def deactivate_user(user_id: UserId, admin: Admin, db: DbSession) -> Response:
    user = find_user(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate yourself")
    user.is_active = False
    db.commit()
    return Response(status_code=204)
