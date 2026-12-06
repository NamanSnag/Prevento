"""Structured logging with automatic secret, traceback, and health PII redaction."""

import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

REDACTED = "[REDACTED]"

_SENSITIVE_KEYS = {
    "authorization",
    "cookie",
    "set-cookie",
    "password",
    "password_hash",
    "token",
    "access_token",
    "refresh_token",
    "id_token",
    "code",
    "state",
    "code_verifier",
    "secret",
    "client_secret",
    "google_client_secret",
    "oauth_state_secret",
    "jwt_secret_key",
    "token_hash_pepper",
    "audit_hash_key",
    "database_url",
    "email",
    "display_name",
    "birth_year",
    "gender",
    "height_cm",
    "activity_level",
    "daily_water_goal_ml",
    "daily_step_goal",
    "daily_calorie_goal",
    "period_tracking_enabled",
}
_SENSITIVE_SUBSTRINGS = ("password", "secret", "token", "authorization", "cookie", "email")

_BEARER_RE = re.compile(r"Bearer\s+[A-Za-z0-9\-_\.]+", re.IGNORECASE)
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
_DB_CRED_RE = re.compile(r"://[^:/@\s]+:[^@\s]+@")


def _is_sensitive_key(key: str | None) -> bool:
    if not key:
        return False
    lowered = key.lower()
    if lowered in _SENSITIVE_KEYS:
        return True
    return any(part in lowered for part in _SENSITIVE_SUBSTRINGS)


def sanitize_log_value(key: str | None, value: Any) -> Any:
    """Redact sensitive keys, bearer tokens, DB credentials, and email addresses."""
    if _is_sensitive_key(key):
        return REDACTED
    if isinstance(value, dict):
        return {k: sanitize_log_value(str(k), v) for k, v in value.items()}
    if isinstance(value, list):
        return [sanitize_log_value(key, item) for item in value]
    if isinstance(value, str):
        masked = _BEARER_RE.sub(f"Bearer {REDACTED}", value)
        masked = _DB_CRED_RE.sub(f"://{REDACTED}:{REDACTED}@", masked)
        masked = _EMAIL_RE.sub(REDACTED, masked)
        return masked
    return value


class JsonLogFormatter(logging.Formatter):
    """Emit structured JSON log lines with redacted messages, context, and tracebacks."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": sanitize_log_value(None, record.getMessage()),
        }
        extra_fields = getattr(record, "extra_fields", None)
        if isinstance(extra_fields, dict):
            payload["context"] = sanitize_log_value(None, extra_fields)
        if record.exc_info:
            payload["exception"] = sanitize_log_value(None, self.formatException(record.exc_info))
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    """Configure root logger with JSON redacting formatter."""
    root = logging.getLogger()
    root.setLevel(level.upper())
    handler = logging.StreamHandler()
    handler.setFormatter(JsonLogFormatter())
    root.handlers = [handler]
