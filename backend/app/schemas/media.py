# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Media library request and response schemas."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

MediaType = Literal[
    "image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"
]


class PresignRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    content_type: MediaType
    size: int = Field(gt=0, le=5 * 1024 * 1024)


class PresignResponse(BaseModel):
    upload_url: str
    key: str
    public_url: str
    expires_in: int = 300


class MediaCreate(BaseModel):
    key: str = Field(
        max_length=255,
        pattern=r"^uploads/\d{4}/\d{2}/[0-9a-f]{32}\.(jpg|png|webp|svg|gif)$",
    )
    alt_text: str = Field(min_length=1, max_length=255, pattern=r".*\S.*")
    width: int | None = Field(default=None, gt=0, le=2147483647)
    height: int | None = Field(default=None, gt=0, le=2147483647)


class MediaUpdate(BaseModel):
    alt_text: str = Field(min_length=1, max_length=255, pattern=r".*\S.*")


class MediaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    key: str
    url: str
    content_type: str
    size_bytes: int
    width: int | None
    height: int | None
    alt_text: str
    uploaded_by_id: UUID | None = Field(validation_alias="uploaded_by_public_id")
    created_at: datetime
    updated_at: datetime


class MediaPage(BaseModel):
    items: list[MediaRead]
    page: int
    limit: int
    total: int
