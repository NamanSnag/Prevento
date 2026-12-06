"""Add app_redirect_uri to oauth_states for mobile OAuth deep-link trampoline.

Revision ID: 0002_oauth_app_redirect
Revises: 0001_initial
Create Date: 2026-12-05
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_oauth_app_redirect"
down_revision: str | Sequence[str] | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "oauth_states",
        sa.Column("app_redirect_uri", sa.String(length=512), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("oauth_states", "app_redirect_uri")
