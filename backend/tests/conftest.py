"""Shared pytest fixtures for module-wise backend tests."""

from collections.abc import Generator
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.database import Base
from app.main import create_app

# Ensure all ORM models are registered on Base.metadata.
from app.modules.audit.models import AuditLog  # noqa: F401
from app.modules.auth.models import OAuthState, RefreshSession  # noqa: F401
from app.modules.identity.models import User, UserIdentity  # noqa: F401
from app.modules.profiles.models import UserProfile  # noqa: F401


@pytest.fixture()
def test_settings(tmp_path: Path) -> Settings:
    db_file = tmp_path / "test_healthtrack.db"
    return Settings(
        ENVIRONMENT="test",
        DATABASE_URL=f"sqlite:///{db_file}",
        POSTGRES_SSL_MODE="",
        JWT_SECRET_KEY="test-jwt-secret-key-with-more-than-32-bytes-1234",
        OAUTH_STATE_SECRET="test-oauth-state-secret-with-more-than-32-bytes",
        TOKEN_HASH_PEPPER="test-token-hash-pepper-with-more-than-32-bytes",
        AUDIT_HASH_KEY="test-audit-hash-key-with-more-than-32-bytes-12",
        GOOGLE_CLIENT_ID="test-google-client.apps.googleusercontent.com",
        GOOGLE_CLIENT_SECRET="test-google-secret",
        GOOGLE_REDIRECT_URI="http://localhost:3000/auth/google/callback",
        CORS_ALLOWED_ORIGINS=["http://localhost:3000"],
        TRUSTED_HOSTS=["localhost", "127.0.0.1", "testserver"],
        AUTH_RATE_LIMIT_REQUESTS=100,
        AUTH_RATE_LIMIT_WINDOW_SECONDS=60,
        ACCOUNT_PURGE_RETENTION_DAYS=30,
    )


@pytest.fixture()
def db_engine(test_settings: Settings) -> Generator[Engine, None, None]:
    engine = create_engine(
        test_settings.DATABASE_URL,
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_connection: Any, _connection_record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def db_session(db_engine: Engine) -> Generator[Session, None, None]:
    session_factory = sessionmaker(
        bind=db_engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def app(test_settings: Settings, db_engine: Engine) -> FastAPI:
    return create_app(settings=test_settings, engine=db_engine)


@pytest.fixture()
def client(app: FastAPI) -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


def register_user(
    client: TestClient,
    email: str = "alice@example.com",
    password: str = "StrongPass123!",
) -> dict[str, Any]:
    res = client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert res.status_code == 201, res.text
    return res.json()


def auth_headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}
