"""SQLAlchemy 2.x engine, session factory, and FastAPI DB dependency."""

from collections.abc import Generator
from typing import Any

from fastapi import Request
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import Settings, get_settings


class Base(DeclarativeBase):
    """Shared declarative base for all Health Track modules."""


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
