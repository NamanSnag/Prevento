"""Application configuration using Pydantic v2 BaseSettings."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_WEAK_SECRET_MARKERS = ("change-me", "local-dev-only", "placeholder", "secret", "example")
_ALLOWED_PROD_SSL_MODES = {"require", "verify-ca", "verify-full"}
_DISALLOWED_PROD_URL_SSL = ("sslmode=disable", "sslmode=allow", "sslmode=prefer")


def _is_weak_secret(value: str) -> bool:
    stripped = value.strip()
    if len(stripped) < 32:
        return True
    lowered = stripped.lower()
    return any(marker in lowered for marker in _WEAK_SECRET_MARKERS)


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    APP_NAME: str = "Health Track API"
    ENVIRONMENT: Literal["local", "test", "staging", "production"] = "local"
    DEBUG: bool = False
    ENABLE_DOCS: bool = True
    LOG_LEVEL: str = "INFO"

    DATABASE_URL: str = "postgresql+psycopg://healthtrack:healthtrack_local_dev@localhost:5432/healthtrack"
    POSTGRES_SSL_MODE: str = "prefer"

    JWT_SECRET_KEY: str = "local-dev-only-jwt-secret-key-change-me-32bytes"
    JWT_ALGORITHM: Literal["HS256", "HS384", "HS512"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, ge=1, le=120)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=14, ge=1, le=90)

    OAUTH_STATE_SECRET: str = "local-dev-only-oauth-state-secret-change-me-32bytes"
    TOKEN_HASH_PEPPER: str = "local-dev-only-token-pepper-change-me-32bytes"
    AUDIT_HASH_KEY: str = "local-dev-only-audit-hash-key-change-me-32bytes"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/google/mobile-redirect"
    ALLOWED_MOBILE_REDIRECT_PREFIXES: list[str] = Field(
        default_factory=lambda: ["healthtrack://", "exp://"]
    )

    CORS_ALLOWED_ORIGINS: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"]
    )
    TRUSTED_HOSTS: list[str] = Field(
        default_factory=lambda: ["localhost", "127.0.0.1", "testserver"]
    )

    AUTH_RATE_LIMIT_REQUESTS: int = Field(default=10, ge=1, le=1000)
    AUTH_RATE_LIMIT_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)

    ACCOUNT_PURGE_RETENTION_DAYS: int = Field(default=30, ge=1, le=365)

    @model_validator(mode="after")
    def validate_production_guardrails(self) -> "Settings":
        """Fail fast when production runs with weak/reused secrets, wildcard origins, or unencrypted DB."""
        if self.ENVIRONMENT != "production":
            return self

        if self.DEBUG:
            raise ValueError("DEBUG must be false in production.")

        crypto_keys = [
            self.JWT_SECRET_KEY,
            self.OAUTH_STATE_SECRET,
            self.TOKEN_HASH_PEPPER,
            self.AUDIT_HASH_KEY,
        ]
        for field_name in (
            "JWT_SECRET_KEY",
            "OAUTH_STATE_SECRET",
            "TOKEN_HASH_PEPPER",
            "AUDIT_HASH_KEY",
        ):
            if _is_weak_secret(getattr(self, field_name)):
                raise ValueError(
                    f"{field_name} must be at least 32 chars and non-placeholder in production."
                )

        if len({k.strip() for k in crypto_keys}) < len(crypto_keys):
            raise ValueError("Cryptographic keys must be distinct in production.")

        if "your-google-client-id" in self.GOOGLE_CLIENT_ID.lower():
            raise ValueError("GOOGLE_CLIENT_ID cannot use placeholder value in production.")
        if "your-google-client-secret" in self.GOOGLE_CLIENT_SECRET.lower():
            raise ValueError("GOOGLE_CLIENT_SECRET cannot use placeholder value in production.")

        if not self.CORS_ALLOWED_ORIGINS or "*" in self.CORS_ALLOWED_ORIGINS:
            raise ValueError("CORS_ALLOWED_ORIGINS must explicitly list origins without '*' in production.")

        if not self.TRUSTED_HOSTS or "*" in self.TRUSTED_HOSTS:
            raise ValueError("TRUSTED_HOSTS must explicitly list hostnames without '*' in production.")

        if any(p.lower().startswith("exp://") for p in self.ALLOWED_MOBILE_REDIRECT_PREFIXES):
            raise ValueError("Expo Go 'exp://' redirect prefix is not allowed in production.")
        if not self.GOOGLE_REDIRECT_URI.lower().startswith("https://"):
            raise ValueError("GOOGLE_REDIRECT_URI must use https:// in production.")

        lowered_url = self.DATABASE_URL.lower()
        if any(bad in lowered_url for bad in _DISALLOWED_PROD_URL_SSL):
            raise ValueError("Production DATABASE_URL cannot disable or downgrade SSL.")

        has_ssl_in_url = any(f"sslmode={m}" in lowered_url for m in _ALLOWED_PROD_SSL_MODES)
        if self.POSTGRES_SSL_MODE not in _ALLOWED_PROD_SSL_MODES and not has_ssl_in_url:
            raise ValueError(
                "Production PostgreSQL requires POSTGRES_SSL_MODE in {'require','verify-ca','verify-full'}."
            )

        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached runtime settings."""
    return Settings()
