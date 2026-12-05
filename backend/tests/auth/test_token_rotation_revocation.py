"""Tests for refresh token rotation, reuse family revocation, expiry, and logout."""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_refresh_token
from app.modules.audit.models import AuditLog
from app.modules.auth.models import RefreshSession
from tests.conftest import auth_headers, register_user


def test_refresh_rotation_and_reuse_revokes_entire_family(client: TestClient) -> None:
    initial = register_user(client, email="rotate@example.com")
    refresh_1 = initial["refresh_token"]

    rot_1 = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
    assert rot_1.status_code == 200
    refresh_2 = rot_1.json()["refresh_token"]
    assert refresh_2 != refresh_1

    # Re-presenting refresh_1 (already rotated) must revoke the entire session family, including refresh_2.
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_1})
    assert reused.status_code == 401

    subsequent = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_2})
    assert subsequent.status_code == 401


def test_expired_refresh_token_rejected_401(
    client: TestClient, db_session: Session, test_settings: Settings
) -> None:
    tokens = register_user(client, email="exp-refresh@example.com")
    token_hash = hash_refresh_token(tokens["refresh_token"], test_settings.TOKEN_HASH_PEPPER)
    session = db_session.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash)
    )
    assert session is not None
    session.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()

    res = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert res.status_code == 401


def test_logout_single_session_unknown_token_and_logout_all(
    client: TestClient, db_session: Session
) -> None:
    session_a = register_user(client, email="multi@example.com", password="StrongPass123!")
    session_b = client.post(
        "/api/v1/auth/login",
        json={"email": "multi@example.com", "password": "StrongPass123!"},
    ).json()
    session_c = client.post(
        "/api/v1/auth/login",
        json={"email": "multi@example.com", "password": "StrongPass123!"},
    ).json()

    unknown_out = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": "unknown-refresh-token-value-12345"},
    )
    assert unknown_out.status_code == 204
    unknown_audit = db_session.scalar(
        select(AuditLog).where(
            AuditLog.event_type == "auth.logout",
            AuditLog.detail_code == "unknown_refresh_token",
        )
    )
    assert unknown_audit is not None and unknown_audit.outcome == "failure"

    out_a = client.post("/api/v1/auth/logout", json={"refresh_token": session_a["refresh_token"]})
    assert out_a.status_code == 204
    assert (
        client.post("/api/v1/auth/refresh", json={"refresh_token": session_a["refresh_token"]}).status_code
        == 401
    )

    rot_b = client.post("/api/v1/auth/refresh", json={"refresh_token": session_b["refresh_token"]})
    assert rot_b.status_code == 200
    session_b_next = rot_b.json()["refresh_token"]

    out_all = client.post(
        "/api/v1/auth/logout-all",
        headers=auth_headers(session_c["access_token"]),
    )
    assert out_all.status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": session_b_next}).status_code == 401
    assert (
        client.post("/api/v1/auth/refresh", json={"refresh_token": session_c["refresh_token"]}).status_code
        == 401
    )
