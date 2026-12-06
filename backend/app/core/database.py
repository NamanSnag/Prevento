"""SQLAlchemy 2.x engine, session factory, declarative base, and shared BaseModel."""

from collections.abc import Generator
from datetime import UTC, datetime
from typing import Any

from fastapi import Request
from sqlalchemy import Boolean, DateTime, Engine, create_engine, false
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from app.core.config import Settings, get_settings


class Base(DeclarativeBase):
    """Shared declarative base for all Health Track modules."""


class BaseModel(Base):
    """Abstract base model providing created_at, updated_at, deleted_at, and is_deleted."""

    __abstract__ = True

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    is_deleted: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default=false(),
        nullable=False,
        index=True,
    )

    def mark_deleted(self, when: datetime | None = None) -> None:
        """Mark this record as soft-deleted consistently."""
        self.is_deleted = True
        self.deleted_at = when or datetime.now(UTC)


def build_engine(settings: Settings | None = None) -> Engine:
    """Create a SQLAlchemy 2.x engine from application settings."""
    cfg = settings or get_settings()
    connect_args: dict[str, Any] = {}
    if (
        cfg.DATABASE_URL.startswith("postgresql")
        and cfg.POSTGRES_SSL_MODE
        and "sslmode=" not in cfg.DATABASE_URL
    ):
        connect_args["sslmode"] = cfg.POSTGRES_SSL_MODE
    return create_engine(
        cfg.DATABASE_URL,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


def build_session_factory(engine: Engine) -> sessionmaker[Session]:
    """Create a session factory bound to the given engine."""
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db(request: Request) -> Generator[Session, None, None]:
    """Yield a scoped database session from app state."""
    session_factory: sessionmaker[Session] = request.app.state.session_factory
    db = session_factory()
    try:
        yield db
    finally:
        db.close()
