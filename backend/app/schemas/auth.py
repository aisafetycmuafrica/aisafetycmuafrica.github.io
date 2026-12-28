# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Staff authentication and account API schemas."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Role = Literal["admin", "editor"]


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=1, max_length=1024)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=1024)
    new_password: str = Field(min_length=12, max_length=1024)


class UserCreate(BaseModel):
    email: EmailStr = Field(max_length=255)
    full_name: str = Field(min_length=1, max_length=120, pattern=r".*\S.*")
    password: str = Field(min_length=12, max_length=1024)
    role: Role


class UserUpdate(BaseModel):
    full_name: str | None = Field(
        default=None, min_length=1, max_length=120, pattern=r".*\S.*"
    )
    role: Role | None = None
    is_active: bool | None = None


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID = Field(validation_alias="public_id")
    email: EmailStr
    full_name: str
    role: Role
    is_active: bool
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserRead


class UserPage(BaseModel):
    items: list[UserRead]
    page: int
    limit: int
    total: int
