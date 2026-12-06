"""Tests for Swagger UI (/docs), ReDoc (/redoc), and OpenAPI schema generation."""

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.core.config import Settings
from app.main import create_app


def test_swagger_and_openapi_enabled_in_non_production(client: TestClient) -> None:
    docs_res = client.get("/docs")
    assert docs_res.status_code == 200
    assert "SwaggerUIBundle" in docs_res.text

    redoc_res = client.get("/redoc")
    assert redoc_res.status_code == 200

    schema_res = client.get("/openapi.json")
    assert schema_res.status_code == 200
    spec = schema_res.json()

    tag_names = {tag["name"] for tag in spec.get("tags", [])}
    assert {"health", "auth", "users", "profiles"}.issubset(tag_names)

    bearer = spec["components"]["securitySchemes"]["BearerAuth"]
    assert bearer["type"] == "http"
    assert bearer["scheme"] == "bearer"
    assert bearer["bearerFormat"] == "JWT"

    assert "/api/v1/auth/login" in spec["paths"]
    assert "/api/v1/users/me" in spec["paths"]
    assert "/api/v1/profiles/me" in spec["paths"]


def test_swagger_disabled_when_enable_docs_false_or_production(
    test_settings: Settings, db_engine: Engine
) -> None:
    disabled_cfg = test_settings.model_copy(update={"ENABLE_DOCS": False})
    with TestClient(create_app(settings=disabled_cfg, engine=db_engine)) as disabled_client:
        assert disabled_client.get("/docs").status_code == 404
        assert disabled_client.get("/redoc").status_code == 404
        assert disabled_client.get("/openapi.json").status_code == 404

    prod_cfg = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        DEBUG=False,
        ENABLE_DOCS=True,
        DATABASE_URL="postgresql+psycopg://u:p@db.internal:5432/healthtrack",
        POSTGRES_SSL_MODE="require",
        JWT_SECRET_KEY="A" * 40,
        OAUTH_STATE_SECRET="B" * 40,
        TOKEN_HASH_PEPPER="C" * 40,
        AUDIT_HASH_KEY="D" * 40,
        GOOGLE_CLIENT_ID="prod-google-client.apps.googleusercontent.com",
        GOOGLE_CLIENT_SECRET="prod-google-secret-value",
        GOOGLE_REDIRECT_URI="https://api.healthtrack.example/api/v1/auth/google/mobile-redirect",
        ALLOWED_MOBILE_REDIRECT_PREFIXES=["healthtrack://"],
        CORS_ALLOWED_ORIGINS=["https://app.healthtrack.example"],
        TRUSTED_HOSTS=["api.healthtrack.example", "testserver"],
    )
    with TestClient(create_app(settings=prod_cfg, engine=db_engine)) as prod_client:
        assert prod_client.get("/docs").status_code == 404
        assert prod_client.get("/redoc").status_code == 404
        assert prod_client.get("/openapi.json").status_code == 404
