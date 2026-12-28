"""Add public UUIDs to staff accounts.

Revision ID: b7a91f32c640
Revises: d6d406b5715e
"""

from uuid import uuid4

import sqlalchemy as sa

from alembic import context, op

revision = "b7a91f32c640"
down_revision = "d6d406b5715e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if context.is_offline_mode():
        raise RuntimeError("User UUID backfill requires an online migration")

    uuid_type = sa.Uuid(as_uuid=True, native_uuid=False)
    op.add_column("users", sa.Column("public_id", uuid_type, nullable=True))
    connection = op.get_bind()
    last_id = 0
    while True:
        ids = (
            connection.execute(
                sa.text(
                    "SELECT id FROM users WHERE id > :last_id ORDER BY id LIMIT 500"
                ),
                {"last_id": last_id},
            )
            .scalars()
            .all()
        )
        if not ids:
            break
        connection.execute(
            sa.text(
                "UPDATE users SET public_id = :public_id, updated_at = updated_at "
                "WHERE id = :id"
            ),
            [{"id": user_id, "public_id": uuid4().hex} for user_id in ids],
        )
        last_id = ids[-1]
    op.alter_column("users", "public_id", existing_type=uuid_type, nullable=False)
    op.create_unique_constraint("uq_users_public_id", "users", ["public_id"])


def downgrade() -> None:
    op.drop_constraint("uq_users_public_id", "users", type_="unique")
    op.drop_column("users", "public_id")
