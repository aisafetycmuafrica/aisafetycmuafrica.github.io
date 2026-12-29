# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Public and staff endpoints for organization, team, and programs."""

from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.api.deps import DbSession, require_role
from app.models.media import Media
from app.models.organization import OrganizationProfile, Program, SocialLink, TeamMember
from app.models.user import User
from app.schemas.organization import (
    OrganizationInput,
    OrganizationRead,
    ProgramCreate,
    ProgramPage,
    ProgramRead,
    ProgramUpdate,
    ReorderItem,
    TeamCreate,
    TeamPage,
    TeamRead,
    TeamUpdate,
)
from app.services.slug import slugify, unique_slug

router = APIRouter(tags=["organization"])
Editor = Annotated[User, Depends(require_role("admin", "editor"))]
Admin = Annotated[User, Depends(require_role("admin"))]
RecordId = Annotated[int, Path(gt=0, le=2**64 - 1)]


def check_media(db: DbSession, media_id: int | None) -> None:
    if (
        media_id is not None
        and db.scalar(select(Media.id).where(Media.id == media_id).with_for_update())
        is None
    ):
        raise HTTPException(status_code=422, detail="Media not found")


def profile(db: DbSession, *, lock: bool = False) -> OrganizationProfile:
    query = select(OrganizationProfile).where(OrganizationProfile.id == 1)
    if lock:
        query = query.with_for_update()
    result = db.scalar(query)
    if result is None:
        raise HTTPException(status_code=503, detail="Organization profile is missing")
    return result


def member(db: DbSession, member_id: int) -> TeamMember:
    result = db.get(TeamMember, member_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Team member not found")
    return result


def program(db: DbSession, program_id: int) -> Program:
    result = db.get(Program, program_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Program not found")
    return result


@router.get("/organization", response_model=OrganizationRead)
def get_organization(db: DbSession) -> OrganizationProfile:
    return profile(db)


@router.put("/admin/organization", response_model=OrganizationRead)
def put_organization(
    data: OrganizationInput, admin: Admin, db: DbSession
) -> OrganizationProfile:
    check_media(db, data.logo_media_id)
    result = profile(db, lock=True)
    for field, value in data.model_dump(exclude={"social_links"}).items():
        setattr(result, field, value)
    result.social_links = [
        SocialLink(**link.model_dump()) for link in data.social_links
    ]
    db.commit()
    db.refresh(result)
    return result


@router.get("/team", response_model=dict[str, list[TeamRead]])
def public_team(db: DbSession) -> dict[str, list[TeamRead]]:
    rows = db.scalars(
        select(TeamMember)
        .where(TeamMember.is_visible.is_(True))
        .order_by(TeamMember.sort_order, TeamMember.id)
    )
    grouped: dict[str, list[TeamRead]] = {}
    for row in rows:
        grouped.setdefault(row.group, []).append(TeamRead.model_validate(row))
    return grouped


@router.get("/admin/team", response_model=TeamPage)
def list_team(
    editor: Editor,
    db: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> TeamPage:
    total = db.scalar(select(func.count()).select_from(TeamMember)) or 0
    rows = db.scalars(
        select(TeamMember)
        .order_by(TeamMember.sort_order, TeamMember.id)
        .offset((page - 1) * limit)
        .limit(limit)
    )
    return TeamPage(
        items=[TeamRead.model_validate(row) for row in rows],
        page=page,
        limit=limit,
        total=total,
    )


@router.post("/admin/team", response_model=TeamRead, status_code=201)
def create_team(data: TeamCreate, editor: Editor, db: DbSession) -> TeamMember:
    check_media(db, data.photo_media_id)
    result = TeamMember(**data.model_dump())
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@router.patch("/admin/team/reorder", status_code=204)
def reorder_team(items: list[ReorderItem], editor: Editor, db: DbSession) -> Response:
    ids = [item.id for item in items]
    if len(set(ids)) != len(ids):
        raise HTTPException(status_code=422, detail="Duplicate team member IDs")
    rows = db.scalars(
        select(TeamMember)
        .where(TeamMember.id.in_(ids))
        .order_by(TeamMember.id)
        .with_for_update()
    )
    by_id = {row.id: row for row in rows}
    if len(by_id) != len(ids):
        raise HTTPException(status_code=404, detail="Team member not found")
    for item in items:
        by_id[item.id].sort_order = item.sort_order
    db.commit()
    return Response(status_code=204)


@router.get("/admin/team/{member_id}", response_model=TeamRead)
def get_team(member_id: RecordId, editor: Editor, db: DbSession) -> TeamMember:
    return member(db, member_id)


@router.patch("/admin/team/{member_id}", response_model=TeamRead)
def update_team(
    member_id: RecordId, data: TeamUpdate, editor: Editor, db: DbSession
) -> TeamMember:
    result = member(db, member_id)
    changes = data.model_dump(exclude_unset=True)
    if "photo_media_id" in changes:
        check_media(db, data.photo_media_id)
    for field, value in changes.items():
        setattr(result, field, value)
    db.commit()
    db.refresh(result)
    return result


@router.delete("/admin/team/{member_id}", status_code=204)
def delete_team(member_id: RecordId, admin: Admin, db: DbSession) -> Response:
    db.delete(member(db, member_id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Team member is referenced"
        ) from exc
    return Response(status_code=204)


@router.get("/programs", response_model=ProgramPage)
def public_programs(
    db: DbSession, page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100)
) -> ProgramPage:
    return program_page(db, page, limit, "published")


@router.get("/programs/{slug}", response_model=ProgramRead)
def public_program(slug: str, db: DbSession) -> Program:
    result = db.scalar(
        select(Program).where(Program.slug == slug, Program.status == "published")
    )
    if result is None:
        raise HTTPException(status_code=404, detail="Program not found")
    return result


def program_page(
    db: DbSession, page: int, limit: int, status: str | None
) -> ProgramPage:
    condition = [] if status is None else [Program.status == status]
    total = db.scalar(select(func.count()).select_from(Program).where(*condition)) or 0
    rows = db.scalars(
        select(Program)
        .where(*condition)
        .order_by(Program.sort_order, Program.id)
        .offset((page - 1) * limit)
        .limit(limit)
    )
    return ProgramPage(
        items=[ProgramRead.model_validate(row) for row in rows],
        page=page,
        limit=limit,
        total=total,
    )


@router.get("/admin/programs", response_model=ProgramPage)
def list_programs(
    editor: Editor,
    db: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Literal["draft", "published"] | None = None,
) -> ProgramPage:
    return program_page(db, page, limit, status)


@router.post("/admin/programs", response_model=ProgramRead, status_code=201)
def create_program(data: ProgramCreate, editor: Editor, db: DbSession) -> Program:
    check_media(db, data.cover_media_id)
    values = data.model_dump(exclude={"slug"})
    for _ in range(10):
        existing = list(db.scalars(select(Program.slug)))
        slug = (
            slugify(data.slug)
            if data.slug is not None
            else unique_slug(data.title, existing)
        )
        result = Program(**values, slug=slug)
        db.add(result)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            if db.scalar(select(Program.id).where(Program.slug == slug)) is None:
                raise
            if data.slug is not None:
                raise HTTPException(
                    status_code=409, detail="Slug already exists"
                ) from exc
            continue
        db.refresh(result)
        return result
    raise HTTPException(status_code=409, detail="Could not allocate a unique slug")


@router.get("/admin/programs/{program_id}", response_model=ProgramRead)
def get_program(program_id: RecordId, editor: Editor, db: DbSession) -> Program:
    return program(db, program_id)


@router.patch("/admin/programs/{program_id}", response_model=ProgramRead)
def update_program(
    program_id: RecordId, data: ProgramUpdate, editor: Editor, db: DbSession
) -> Program:
    result = program(db, program_id)
    changes = data.model_dump(exclude_unset=True)
    if "cover_media_id" in changes:
        check_media(db, data.cover_media_id)
    if data.slug is not None:
        changes["slug"] = slugify(data.slug)
    for field, value in changes.items():
        setattr(result, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if (
            data.slug is not None
            and db.scalar(
                select(Program.id).where(
                    Program.slug == slugify(data.slug), Program.id != program_id
                )
            )
            is not None
        ):
            raise HTTPException(status_code=409, detail="Slug already exists") from exc
        raise
    db.refresh(result)
    return result


@router.post("/admin/programs/{program_id}/publish", response_model=ProgramRead)
def publish_program(program_id: RecordId, editor: Editor, db: DbSession) -> Program:
    result = program(db, program_id)
    result.status = "published"
    if result.published_at is None:
        result.published_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(result)
    return result


@router.post("/admin/programs/{program_id}/unpublish", response_model=ProgramRead)
def unpublish_program(program_id: RecordId, editor: Editor, db: DbSession) -> Program:
    result = program(db, program_id)
    result.status = "draft"
    db.commit()
    db.refresh(result)
    return result


@router.delete("/admin/programs/{program_id}", status_code=204)
def delete_program(program_id: RecordId, admin: Admin, db: DbSession) -> Response:
    db.delete(program(db, program_id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Program is referenced") from exc
    return Response(status_code=204)
