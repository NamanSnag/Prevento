"""Add optional gender column and check constraint to user_profiles.

Revision ID: 0004_profile_gender
Revises: 0003_base_model_soft_delete
Create Date: 2026-12-06
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0004_profile_gender"
down_revision: str | Sequence[str] | None = "0003_base_model_soft_delete"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("user_profiles") as batch_op:
        batch_op.add_column(sa.Column("gender", sa.String(length=32), nullable=True))
        batch_op.create_check_constraint(
            "ck_profile_gender",
            "gender IS NULL OR gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say')",
        )


def downgrade() -> None:
    with op.batch_alter_table("user_profiles") as batch_op:
        batch_op.drop_constraint("ck_profile_gender", type_="check")
        batch_op.drop_column("gender")
