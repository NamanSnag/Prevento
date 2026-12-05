"""Alembic migration environment importing all module metadata."""

from logging.config import fileConfig

from sqlalchemy import create_engine, pool

from alembic import context
from app.core.config import get_settings
from app.core.database import Base, build_engine

# Import all ORM models so Base.metadata includes every table.
from app.modules.audit.models import AuditLog  # noqa: F401
from app.modules.auth.models import OAuthState, RefreshSession  # noqa: F401
from app.modules.identity.models import User, UserIdentity  # noqa: F401
from app.modules.profiles.models import UserProfile  # noqa: F401

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _get_database_url() -> str:
    configured = config.get_main_option("sqlalchemy.url")
    if configured:
        return configured
    return get_settings().DATABASE_URL


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    context.configure(
        url=_get_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode, reusing core SSL settings when URL isn't overridden."""
    configured = config.get_main_option("sqlalchemy.url")
    if configured:
        connectable = create_engine(configured, poolclass=pool.NullPool)
    else:
        connectable = build_engine(get_settings())
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
    connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
