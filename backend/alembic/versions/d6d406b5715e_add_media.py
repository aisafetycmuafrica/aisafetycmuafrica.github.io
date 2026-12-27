"""Add media library.

Revision ID: d6d406b5715e
Revises: f19b6a2c83d7
"""

import sqlalchemy as sa
from sqlalchemy.dialects import mysql

from alembic import op

revision = "d6d406b5715e"
down_revision = "f19b6a2c83d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "media",
        sa.Column("id", mysql.BIGINT(unsigned=True), primary_key=True),
        sa.Column("key", sa.String(255), nullable=False, unique=True),
        sa.Column("url", sa.String(500), nullable=False),
        sa.Column("content_type", sa.String(80), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer()),
        sa.Column("height", sa.Integer()),
        sa.Column("alt_text", sa.String(255), nullable=False),
        sa.Column("uploaded_by_id", mysql.BIGINT(unsigned=True), nullable=True),
        sa.ForeignKeyConstraint(["uploaded_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.Column(
            "created_at",
            mysql.DATETIME(fsp=6),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP(6)"),
        ),
        sa.Column(
            "updated_at",
            mysql.DATETIME(fsp=6),
            nullable=False,
            server_default=sa.text(
                "CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)"
            ),
        ),
    )


def downgrade() -> None:
    op.drop_table("media")
