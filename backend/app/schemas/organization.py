# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Organization, team, and program API schemas."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

Name120 = Annotated[str, Field(min_length=1, max_length=120, pattern=r".*\S.*")]
Name160 = Annotated[str, Field(min_length=1, max_length=160, pattern=r".*\S.*")]
Url = Annotated[str, Field(min_length=1, max_length=500, pattern=r"^https?://\S+$")]
MediaId = Annotated[int, Field(gt=0, le=2**64 - 1)]
SortOrder = Annotated[int, Field(ge=-(2**31), le=2**31 - 1)]
TextBody = Annotated[str, Field(max_length=16383)]
LongBody = Annotated[str, Field(max_length=4194303)]
Group = Literal["core", "volunteer", "faculty", "advisor", "alumni"]
Tone = Literal["open", "upcoming", "closed"]


class MediaEmbed(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    url: str
    alt_text: str
    width: int | None
    height: int | None


class SocialLinkInput(BaseModel):
    platform: Annotated[str, Field(min_length=1, max_length=40, pattern=r".*\S.*")]
    url: Url
    sort_order: SortOrder = 0


class SocialLinkRead(SocialLinkInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class OrganizationInput(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "ASICA",
                    "full_name": "AI Safety Initiative at CMU Africa",
                    "tagline": "Building a safer AI future",
                    "mission": "Advance AI safety.",
                    "about": "A student-led initiative.",
                    "contact_email": "contact@example.com",
                    "location": "Kigali, Rwanda",
                    "seo_description": "AI safety research and education.",
                    "social_links": [],
                }
            ]
        }
    )
    name: Name120
    full_name: Annotated[str, Field(min_length=1, max_length=255, pattern=r".*\S.*")]
    tagline: Annotated[str, Field(max_length=255)]
    mission: TextBody
    about: LongBody
    contact_email: Annotated[EmailStr, Field(max_length=255)] | Literal[""]
    location: Annotated[str, Field(max_length=255)]
    logo_media_id: MediaId | None = None
    seo_description: Annotated[str, Field(max_length=300)]
    social_links: list[SocialLinkInput]


class OrganizationRead(OrganizationInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    logo: MediaEmbed | None
    social_links: list[SocialLinkRead]


class TeamCreate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"name": "Example", "role": "Lead", "group": "core", "bio": ""}
            ]
        }
    )
    name: Name120
    role: Name120
    group: Group
    bio: TextBody = ""
    photo_media_id: MediaId | None = None
    linkedin_url: Url | None = None
    github_url: Url | None = None
    website_url: Url | None = None
    is_open_position: bool = False
    is_visible: bool = True
    sort_order: SortOrder = 0


class TeamUpdate(BaseModel):
    name: Name120 | None = None
    role: Name120 | None = None
    group: Group | None = None
    bio: TextBody | None = None
    photo_media_id: MediaId | None = None
    linkedin_url: Url | None = None
    github_url: Url | None = None
    website_url: Url | None = None
    is_open_position: bool | None = None
    is_visible: bool | None = None
    sort_order: SortOrder | None = None

    @model_validator(mode="after")
    def reject_nulls(self) -> "TeamUpdate":
        required = {
            "name",
            "role",
            "group",
            "bio",
            "is_open_position",
            "is_visible",
            "sort_order",
        }
        if any(
            getattr(self, field) is None for field in self.model_fields_set & required
        ):
            raise ValueError("Non-nullable fields cannot be null")
        return self


class TeamRead(TeamCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    photo: MediaEmbed | None
    created_at: datetime
    updated_at: datetime


class TeamPage(BaseModel):
    items: list[TeamRead]
    page: int
    limit: int
    total: int


class ReorderItem(BaseModel):
    id: MediaId
    sort_order: SortOrder


class ProgramCreate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "title": "AI Safety Fundamentals",
                    "level": "Fundamentals",
                    "status_label": "Open",
                    "status_tone": "open",
                    "summary": "Study AI safety.",
                    "body": "Program details.",
                }
            ]
        }
    )
    title: Name160
    slug: (
        Annotated[str, Field(min_length=1, max_length=160, pattern=r".*\S.*")] | None
    ) = None
    level: Annotated[str, Field(min_length=1, max_length=60, pattern=r".*\S.*")]
    status_label: Annotated[str, Field(min_length=1, max_length=60, pattern=r".*\S.*")]
    status_tone: Tone
    summary: Annotated[str, Field(max_length=300)]
    body: LongBody
    apply_url: Url | None = None
    cover_media_id: MediaId | None = None
    sort_order: SortOrder = 0


class ProgramUpdate(BaseModel):
    title: Name160 | None = None
    slug: (
        Annotated[str, Field(min_length=1, max_length=160, pattern=r".*\S.*")] | None
    ) = None
    level: (
        Annotated[str, Field(min_length=1, max_length=60, pattern=r".*\S.*")] | None
    ) = None
    status_label: (
        Annotated[str, Field(min_length=1, max_length=60, pattern=r".*\S.*")] | None
    ) = None
    status_tone: Tone | None = None
    summary: Annotated[str, Field(max_length=300)] | None = None
    body: LongBody | None = None
    apply_url: Url | None = None
    cover_media_id: MediaId | None = None
    sort_order: SortOrder | None = None

    @model_validator(mode="after")
    def reject_nulls(self) -> "ProgramUpdate":
        required = {
            "title",
            "slug",
            "level",
            "status_label",
            "status_tone",
            "summary",
            "body",
            "sort_order",
        }
        if any(
            getattr(self, field) is None for field in self.model_fields_set & required
        ):
            raise ValueError("Non-nullable fields cannot be null")
        return self


class ProgramRead(ProgramCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    status: Literal["draft", "published"]
    published_at: datetime | None
    cover: MediaEmbed | None
    created_at: datetime
    updated_at: datetime


class ProgramPage(BaseModel):
    items: list[ProgramRead]
    page: int
    limit: int
    total: int
