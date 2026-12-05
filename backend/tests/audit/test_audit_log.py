"""Tests for HIPAA-aligned append-only audit logs and identifier hashing."""

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import pseudonymize_identifier
from app.modules.audit.models import AuditLog
from app.modules.identity.models import User
from tests.conftest import auth_headers, register_user


def test_audit_logs_capture_hashed_actor_and_ip_without_phi(
    client: TestClient, db_session: Session, test_settings: Settings
) -> None:
    tokens = register_user(client, email="audituser@example.com")
    headers = auth_headers(tokens["access_token"])

    client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"display_name": "Sensitive Name", "height_cm": 175.0},
    )
    client.post("/api/v1/auth/login", json={"email": "audituser@example.com", "password": "wrong"})
    client.delete("/api/v1/users/me", headers=headers)

    user = db_session.scalar(select(User).where(User.email == "audituser@example.com"))
    assert user is not None
    expected_user_hash = pseudonymize_identifier(str(user.id), test_settings.AUDIT_HASH_KEY)

    logs = db_session.scalars(select(AuditLog).order_by(AuditLog.occurred_at)).all()
    event_types = [entry.event_type for entry in logs]
    assert "auth.register" in event_types
    assert "profile.update" in event_types
    assert "auth.login" in event_types
    assert "account.soft_delete" in event_types

    for entry in logs:
        if entry.actor_hash:
            assert len(entry.actor_hash) == 64
            assert "audituser@example.com" not in entry.actor_hash
            assert str(user.id) not in entry.actor_hash
        if entry.ip_hash:
            assert len(entry.ip_hash) == 64
            assert "testclient" not in entry.ip_hash
        assert "Sensitive Name" not in (entry.detail_code or "")

    assert any(entry.actor_hash == expected_user_hash for entry in logs)
