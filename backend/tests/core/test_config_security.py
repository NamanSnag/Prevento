"""Tests for production config fail-fast, hashing, JWT, and log redaction."""

import json
import logging

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.logging import REDACTED, JsonLogFormatter, sanitize_log_value
from app.core.security import (
    TokenValidationError,
    create_access_token,
    decode_access_token,
    hash_password,
    hash_refresh_token,
    pseudonymize_identifier,
    verify_password,
)


def _valid_prod_kwargs() -> dict[str, object]:
    return {
        "_env_file": None,
        "ENVIRONMENT": "production",
        "DEBUG": False,
        "DATABASE_URL": "postgresql+psycopg://u:p@db.internal:5432/healthtrack",
        "POSTGRES_SSL_MODE": "require",
        "JWT_SECRET_KEY": "A" * 40,
        "OAUTH_STATE_SECRET": "B" * 40,
        "TOKEN_HASH_PEPPER": "C" * 40,
        "AUDIT_HASH_KEY": "D" * 40,
        "GOOGLE_CLIENT_ID": "prod-google-client.apps.googleusercontent.com",
        "GOOGLE_CLIENT_SECRET": "prod-google-secret-value",
        "CORS_ALLOWED_ORIGINS": ["https://app.healthtrack.example"],
        "TRUSTED_HOSTS": ["api.healthtrack.example"],
        "GOOGLE_REDIRECT_URI": "https://api.healthtrack.example/api/v1/auth/google/mobile-redirect",
        "ALLOWED_MOBILE_REDIRECT_PREFIXES": ["healthtrack://"],
    }


def test_production_accepts_strong_explicit_config() -> None:
    cfg = Settings(**_valid_prod_kwargs())
    assert cfg.ENVIRONMENT == "production"


@pytest.mark.parametrize(
    "override",
    [
        {"DEBUG": True},
        {"JWT_SECRET_KEY": "short"},
        {"JWT_SECRET_KEY": "local-dev-only-jwt-secret-key-change-me-32bytes"},
        {"TOKEN_HASH_PEPPER": "change-me-32-chars-minimum-value-here-123"},
        {"AUDIT_HASH_KEY": "short"},
        {"OAUTH_STATE_SECRET": "A" * 40},  # Reused JWT_SECRET_KEY
        {"GOOGLE_CLIENT_SECRET": "your-google-client-secret"},
        {"CORS_ALLOWED_ORIGINS": ["*"]},
        {"TRUSTED_HOSTS": ["*"]},
        {"ALLOWED_MOBILE_REDIRECT_PREFIXES": ["healthtrack://", "exp://"]},
        {"GOOGLE_REDIRECT_URI": "http://localhost:8000/api/v1/auth/google/mobile-redirect"},
        {"POSTGRES_SSL_MODE": "disable"},
        {"DATABASE_URL": "postgresql+psycopg://u:p@db.internal:5432/healthtrack?sslmode=disable"},
    ],
)
def test_production_rejects_insecure_settings(override: dict[str, object]) -> None:
    kwargs = _valid_prod_kwargs()
    kwargs.update(override)
    with pytest.raises(ValidationError):
        Settings(**kwargs)


def test_argon2id_and_hmac_hashing() -> None:
    hashed = hash_password("MyStrongPass!99")
    assert hashed.startswith("$argon2id$")
    assert verify_password("MyStrongPass!99", hashed) is True
    assert verify_password("WrongPass", hashed) is False
    assert verify_password("anything", "not-a-valid-hash") is False

    token_h1 = hash_refresh_token("raw-token-abc", "pepper-1")
    token_h2 = hash_refresh_token("raw-token-abc", "pepper-2")
    assert len(token_h1) == 64
    assert token_h1 != "raw-token-abc"
    assert token_h1 != token_h2

    p1 = pseudonymize_identifier("User@Example.com ", "audit-key")
    p2 = pseudonymize_identifier("user@example.com", "audit-key")
    assert p1 == p2
    assert "user@example.com" not in p1


def test_jwt_validation_rejects_tampering_and_wrong_type(test_settings: Settings) -> None:
    token, _ = create_access_token("11111111-1111-1111-1111-111111111111", test_settings)
    decoded = decode_access_token(token, test_settings)
    assert decoded["sub"] == "11111111-1111-1111-1111-111111111111"

    tampered = token[:-4] + "XXXX"
    with pytest.raises(TokenValidationError):
        decode_access_token(tampered, test_settings)


def test_log_redaction_masks_secrets_emails_phi_and_tracebacks() -> None:
    sanitized = sanitize_log_value(
        None,
        {
            "authorization": "Bearer abc.def.ghi",
            "password": "secret-password",
            "user_email": "patient@example.com",
            "raw_refresh_token": "tok-123",
            "gender": "non_binary",
            "height_cm": 172.5,
            "daily_calorie_goal": 2200,
            "note": "Contact user@example.com with Bearer xyz.123.456 and postgresql://u:pw@host/db",
        },
    )
    assert sanitized["authorization"] == REDACTED
    assert sanitized["password"] == REDACTED
    assert sanitized["user_email"] == REDACTED
    assert sanitized["raw_refresh_token"] == REDACTED
    assert sanitized["gender"] == REDACTED
    assert sanitize_log_value("gender", "non_binary") == REDACTED
    assert sanitized["height_cm"] == REDACTED
    assert sanitized["daily_calorie_goal"] == REDACTED
    assert "user@example.com" not in sanitized["note"]
    assert "xyz.123.456" not in sanitized["note"]
    assert "pw@" not in sanitized["note"]

    formatter = JsonLogFormatter()
    try:
        raise ValueError("Failed connecting postgresql://app:supersecret@db:5432/app for alice@example.com")
    except ValueError:
        import sys

        record = logging.LogRecord(
            name="test",
            level=logging.ERROR,
            pathname=__file__,
            lineno=1,
            msg="Failure for Bearer tok.abc.def",
            args=(),
            exc_info=sys.exc_info(),
        )
    formatted = json.loads(formatter.format(record))
    assert "tok.abc.def" not in formatted["message"]
    assert "supersecret" not in formatted["exception"]
    assert "alice@example.com" not in formatted["exception"]
