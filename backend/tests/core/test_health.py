"""Core health and global error handling tests."""

from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.database import get_db
from app.main import create_app


def test_health_ok(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_health_db_failure_returns_503_without_internal_details(
    app: FastAPI, client: TestClient
) -> None:
    class _BrokenSession:
        def execute(self, *_args: object, **_kwargs: object) -> None:
            raise RuntimeError("sensitive connection string leaked?")

    def _broken_db():
        yield _BrokenSession()

    app.dependency_overrides[get_db] = _broken_db
    try:
        res = client.get("/health")
        assert res.status_code == 503
        assert res.json() == {"detail": "Database unavailable."}
        assert "sensitive" not in res.text
    finally:
        app.dependency_overrides.clear()


def test_unhandled_exception_returns_safe_500(test_settings: Settings, db_engine) -> None:
    boom_app = create_app(settings=test_settings, engine=db_engine)
    router = APIRouter()

    @router.get("/boom")
    def _boom() -> None:
        raise RuntimeError("postgresql://dbuser:supersecret@db/prod")

    boom_app.include_router(router)
    with TestClient(boom_app, raise_server_exceptions=False) as boom_client:
        res = boom_client.get("/boom")
        assert res.status_code == 500
        assert res.json() == {"detail": "Internal server error."}
        assert "supersecret" not in res.text
