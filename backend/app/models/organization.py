# Author: Ramsey Njema <rnjema@andrew.cmu.edu>
"""Organization profile, team, and program models."""

from sqlalchemy import Boolean, CheckConstraint, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, IdMixin, PublishableMixin, SlugMixin, TimestampMixin
from app.models.media import Media


class OrganizationProfile(TimestampMixin, Base):
    """The single editable organization profile."""

    __tablename__ = "organization_profile"
    __table_args__ = (CheckConstraint("id = 1", name="ck_organization_singleton"),)

    id: Mapped[int] = mapped_column(
        mysql.BIGINT(unsigned=True), primary_key=True, autoincrement=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    tagline: Mapped[str] = mapped_column(String(255), nullable=False)
    mission: Mapped[str] = mapped_column(Text, nullable=False)
    about: Mapped[str] = mapped_column(mysql.MEDIUMTEXT, nullable=False)
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False)
    location: Mapped[str] = mapped_column(String(255), nullable=False)
    logo_media_id: Mapped[int | None] = mapped_column(
        mysql.BIGINT(unsigned=True), ForeignKey("media.id", ondelete="SET NULL")
    )
    seo_description: Mapped[str] = mapped_column(String(300), nullable=False)
    logo: Mapped[Media | None] = relationship(lazy="selectin")
    social_links: Mapped[list["SocialLink"]] = relationship(
        cascade="all, delete-orphan",
        order_by="(SocialLink.sort_order, SocialLink.id)",
        lazy="selectin",
    )


class SocialLink(IdMixin, TimestampMixin, Base):
    """An ordered social link belonging to the organization."""

    __tablename__ = "social_links"
    organization_id: Mapped[int] = mapped_column(
        mysql.BIGINT(unsigned=True),
        ForeignKey("organization_profile.id", ondelete="CASCADE"),
        nullable=False,
    )
    platform: Mapped[str] = mapped_column(String(40), nullable=False)
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")


class TeamMember(IdMixin, TimestampMixin, Base):
    """A staff or volunteer profile."""

    __tablename__ = "team_members"
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(120), nullable=False)
    group: Mapped[str] = mapped_column(
        Enum("core", "volunteer", "faculty", "advisor", "alumni", name="team_group"),
        nullable=False,
    )
    bio: Mapped[str] = mapped_column(Text, nullable=False)
    photo_media_id: Mapped[int | None] = mapped_column(
        mysql.BIGINT(unsigned=True), ForeignKey("media.id", ondelete="SET NULL")
    )
    linkedin_url: Mapped[str | None] = mapped_column(String(500))
    github_url: Mapped[str | None] = mapped_column(String(500))
    website_url: Mapped[str | None] = mapped_column(String(500))
    is_open_position: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="0"
    )
    is_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="1"
    )
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    photo: Mapped[Media | None] = relationship(lazy="selectin")


class Program(IdMixin, TimestampMixin, SlugMixin, PublishableMixin, Base):
    """An editable, publishable program."""

    __tablename__ = "programs"
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    level: Mapped[str] = mapped_column(String(60), nullable=False)
    status_label: Mapped[str] = mapped_column(String(60), nullable=False)
    status_tone: Mapped[str] = mapped_column(
        Enum("open", "upcoming", "closed", name="program_status_tone"), nullable=False
    )
    summary: Mapped[str] = mapped_column(String(300), nullable=False)
    body: Mapped[str] = mapped_column(mysql.MEDIUMTEXT, nullable=False)
    apply_url: Mapped[str | None] = mapped_column(String(500))
    cover_media_id: Mapped[int | None] = mapped_column(
        mysql.BIGINT(unsigned=True), ForeignKey("media.id", ondelete="SET NULL")
    )
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    cover: Mapped[Media | None] = relationship(lazy="selectin")
