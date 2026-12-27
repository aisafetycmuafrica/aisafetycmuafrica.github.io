# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Protected media library endpoints."""

import logging
from datetime import datetime, timezone
from typing import Annotated
from uuid import uuid4

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app.api.deps import DbSession, require_role
from app.models.media import Media
from app.models.user import User
from app.schemas.media import (
    MediaCreate,
    MediaPage,
    MediaRead,
    MediaUpdate,
    PresignRequest,
    PresignResponse,
)
from app.services.r2 import R2Service, get_r2

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin/media", tags=["media"])
Editor = Annotated[User, Depends(require_role("admin", "editor"))]
Admin = Annotated[User, Depends(require_role("admin"))]
Storage = Annotated[R2Service, Depends(get_r2)]
MediaId = Annotated[int, Path(ge=1, le=2**64 - 1)]
EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "image/gif": "gif",
}


@router.post("/presign", response_model=PresignResponse)
def presign(data: PresignRequest, editor: Editor, storage: Storage) -> PresignResponse:
    now = datetime.now(timezone.utc)
    key = f"uploads/{now:%Y/%m}/{uuid4().hex}.{EXTENSIONS[data.content_type]}"
    try:
        upload_url = storage.presign_put(key, data.content_type)
    except (ClientError, BotoCoreError) as exc:
        logger.exception("Could not presign media upload")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    return PresignResponse(
        upload_url=upload_url, key=key, public_url=storage.public_url(key)
    )


@router.post("", response_model=MediaRead, status_code=201)
def register(
    data: MediaCreate, editor: Editor, db: DbSession, storage: Storage
) -> Media:
    try:
        metadata = storage.head(data.key)
    except ClientError as exc:
        if exc.response.get("ResponseMetadata", {}).get("HTTPStatusCode") == 404:
            raise HTTPException(
                status_code=404, detail="Uploaded object not found"
            ) from exc
        logger.exception("Could not inspect media object")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    except BotoCoreError as exc:
        logger.exception("Could not inspect media object")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    content_type = metadata["ContentType"]
    size = metadata["ContentLength"]
    if content_type not in EXTENSIONS or not 0 < size <= 5 * 1024 * 1024:
        raise HTTPException(
            status_code=422, detail="Invalid uploaded object type or size"
        )
    if not data.key.endswith("." + EXTENSIONS[content_type]):
        raise HTTPException(status_code=422, detail="Object type does not match key")
    url = storage.public_url(data.key)
    if len(url) > 500:
        raise HTTPException(status_code=503, detail="Media public URL is too long")
    media = Media(
        key=data.key,
        url=url,
        content_type=content_type,
        size_bytes=size,
        width=data.width,
        height=data.height,
        alt_text=data.alt_text.strip(),
        uploaded_by_id=editor.id,
    )
    db.add(media)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        if db.scalar(select(Media.id).where(Media.key == data.key)) is not None:
            raise HTTPException(
                status_code=409, detail="Media already registered"
            ) from exc
        raise
    try:
        storage.publish(data.key, metadata["ETag"], content_type)
    except ClientError as exc:
        db.rollback()
        if exc.response.get("ResponseMetadata", {}).get("HTTPStatusCode") == 412:
            raise HTTPException(
                status_code=409, detail="Uploaded object changed; retry registration"
            ) from exc
        logger.exception("Could not publish media object")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    except BotoCoreError as exc:
        db.rollback()
        logger.exception("Could not publish media object")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    db.commit()
    db.refresh(media)
    return media


@router.get("", response_model=MediaPage)
def list_media(
    editor: Editor,
    db: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> MediaPage:
    total = db.scalar(select(func.count()).select_from(Media)) or 0
    rows = db.scalars(
        select(Media).order_by(Media.id.desc()).offset((page - 1) * limit).limit(limit)
    )
    return MediaPage(
        items=[MediaRead.model_validate(row) for row in rows],
        page=page,
        limit=limit,
        total=total,
    )


@router.patch("/{media_id}", response_model=MediaRead)
def update_media(
    media_id: MediaId, data: MediaUpdate, editor: Editor, db: DbSession
) -> Media:
    media = db.get(Media, media_id)
    if media is None:
        raise HTTPException(status_code=404, detail="Media not found")
    media.alt_text = data.alt_text.strip()
    db.commit()
    db.refresh(media)
    return media


@router.delete("/{media_id}", status_code=204)
def delete_media(
    media_id: MediaId, admin: Admin, db: DbSession, storage: Storage
) -> Response:
    media = db.scalar(select(Media).where(Media.id == media_id).with_for_update())
    if media is None:
        raise HTTPException(status_code=404, detail="Media not found")
    references = db.execute(
        text(
            "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE "
            "WHERE REFERENCED_TABLE_SCHEMA = DATABASE() "
            "AND REFERENCED_TABLE_NAME = 'media' AND REFERENCED_COLUMN_NAME = 'id'"
        )
    )
    quote = db.get_bind().dialect.identifier_preparer.quote
    for table_name, column_name in references:
        query = text(
            f"SELECT 1 FROM {quote(table_name)} "
            f"WHERE {quote(column_name)} = :media_id LIMIT 1 FOR UPDATE"
        )
        if db.execute(query, {"media_id": media_id}).first() is not None:
            raise HTTPException(status_code=409, detail="Media is still referenced")
    key = media.key
    try:
        db.delete(media)
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Media is still referenced"
        ) from exc
    try:
        storage.delete(key)
    except (ClientError, BotoCoreError) as exc:
        db.rollback()
        logger.exception("Could not delete media object")
        raise HTTPException(
            status_code=503, detail="Media storage unavailable"
        ) from exc
    db.commit()
    return Response(status_code=204)
