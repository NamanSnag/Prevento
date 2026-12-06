"""Tests for user identity endpoints, soft deletion, session revocation, and retention purge."""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import pseudonymize_identifier
from app.modules.audit.models import AuditLog
from app.modules.auth.models import RefreshSession
from app.modules.identity.models import User
from app.modules.identity.service import purge_expired_deleted_users
from app.modules.profiles.models import UserProfile
from tests.conftest import auth_headers, register_user


def test_get_and_soft_delete_user_revokes_sessions_and_blocks_access(
    client: TestClient, db_session: Session
) -> None:
    tokens = register_user(client, email="softdel@example.com")
    headers = auth_headers(tokens["access_token"])

    me = client.get("/api/v1/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "softdel@example.com"
    assert "password_hash" not in me.json()

    deleted = client.delete("/api/v1/users/me", headers=headers)
    assert deleted.status_code == 200
    body = deleted.json()
    assert body["status"] == "scheduled_for_deletion"
    assert body["deleted_at"] is not None
    assert body["purge_after"] is not None

    # Unexpired JWT must immediately be denied after soft deletion.
    assert client.get("/api/v1/users/me", headers=headers).status_code == 403
    assert client.get("/api/v1/profiles/me", headers=headers).status_code == 403

    # Refresh token must immediately fail because all user sessions were revoked.
    refresh_res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert refresh_res.status_code == 401

    db_session.expire_all()
    user = db_session.scalar(select(User).where(User.email == "softdel@example.com"))
    assert user is not None
    assert user.is_active is False
    assert user.is_deleted is True
    assert user.deleted_at is not None
    profile = db_session.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    assert profile is not None
    assert profile.is_deleted is True
    assert profile.deleted_at is not None
    sessions = db_session.scalars(
        select(RefreshSession).where(RefreshSession.user_id == user.id)
    ).all()
    assert len(sessions) == 1
    assert sessions[0].revoked_at is not None


def test_purge_expired_deleted_users_only_purges_past_retention_and_audits(
    client: TestClient, db_session: Session, test_settings: Settings
) -> None:
    expired_tokens = register_user(client, email="expired@example.com")
    active_del_tokens = register_user(client, email="grace@example.com")
    keep_tokens = register_user(client, email="keep@example.com")

    assert client.delete("/api/v1/users/me", headers=auth_headers(expired_tokens["access_token"])).status_code == 200
    assert client.delete("/api/v1/users/me", headers=auth_headers(active_del_tokens["access_token"])).status_code == 200
    assert client.get("/api/v1/users/me", headers=auth_headers(keep_tokens["access_token"])).status_code == 200

    expired_user = db_session.scalar(select(User).where(User.email == "expired@example.com"))
    assert expired_user is not None
    expired_id = expired_user.id
    expired_user.purge_after = datetime.now(UTC) - timedelta(days=1)
    db_session.commit()

    purged_count = purge_expired_deleted_users(
        db_session, test_settings, now=datetime.now(UTC)
    )
    assert purged_count == 1

    db_session.expire_all()
    assert db_session.scalar(select(User).where(User.email == "expired@example.com")) is None
    assert db_session.scalar(select(UserProfile).where(UserProfile.user_id == expired_id)) is None
    assert db_session.scalar(select(User).where(User.email == "grace@example.com")) is not None
    assert db_session.scalar(select(User).where(User.email == "keep@example.com")) is not None

    expected_hash = pseudonymize_identifier(str(expired_id), test_settings.AUDIT_HASH_KEY)
    purge_audit = db_session.scalar(
        select(AuditLog).where(
            AuditLog.event_type == "account.purge",
            AuditLog.actor_hash == expected_hash,
        )
    )
    assert purge_audit is not None
    assert purge_audit.outcome == "success"
