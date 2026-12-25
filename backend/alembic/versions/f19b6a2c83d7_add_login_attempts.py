"""Add shared login rate-limit counters.

Revision ID: f19b6a2c83d7
Revises: a813bc76e420
"""

from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import mysql

from alembic import op

revision: str = "f19b6a2c83d7"
down_revision: Union[str, None] = "a813bc76e420"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "login_attempts",
        sa.Column("account_key", mysql.BINARY(32), primary_key=True),
        sa.Column("window_start", mysql.DATETIME(fsp=6), nullable=False),
        sa.Column("attempts", mysql.INTEGER(unsigned=True), nullable=False),
    )
    op.create_index(
        "ix_login_attempts_window_start", "login_attempts", ["window_start"]
    )


def downgrade() -> None:
    op.drop_index("ix_login_attempts_window_start", table_name="login_attempts")
    op.drop_table("login_attempts")
