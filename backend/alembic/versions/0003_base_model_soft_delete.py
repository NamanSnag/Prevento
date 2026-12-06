"""Add BaseModel soft-delete fields (is_deleted, deleted_at) to users and user_profiles.

Revision ID: 0003_base_model_soft_delete
Revises: 0002_oauth_app_redirect
Create Date: 2026-12-05
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0003_base_model_soft_delete"
down_revision: str | Sequence[str] | None = "0002_oauth_app_redirect"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_users_is_deleted", "users", ["is_deleted"], unique=False)

    op.add_column(
        "user_profiles",
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "user_profiles",
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_user_profiles_is_deleted", "user_profiles", ["is_deleted"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_user_profiles_is_deleted", table_name="user_profiles")
    op.drop_column("user_profiles", "is_deleted")
    op.drop_column("user_profiles", "deleted_at")
    op.drop_index("ix_users_is_deleted", table_name="users")
    op.drop_column("users", "is_deleted")
