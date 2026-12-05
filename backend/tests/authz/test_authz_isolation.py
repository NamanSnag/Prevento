"""Tests for authorization dependencies and cross-user ownership isolation."""

from datetime import timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import create_access_token
from app.modules.authz.ownership import ensure_owner
from tests.conftest import auth_headers, register_user


def test_missing_and_invalid_bearer_tokens_rejected_401(client: TestClient) -> None:
    assert client.get("/api/v1/users/me").status_code == 401
    assert client.get("/api/v1/users/me", headers={"Authorization": "Bearer bad.token"}).status_code == 401


def test_expired_jwt_rejected_401(client: TestClient, test_settings: Settings) -> None:
    register_user(client, email="expuser@example.com")
    expired_token, _ = create_access_token(
        uuid4(),
        test_settings,
        expires_delta=timedelta(minutes=-5),
    )
    res = client.get("/api/v1/users/me", headers=auth_headers(expired_token))
    assert res.status_code == 401


def test_ensure_owner_rejects_other_users_403() -> None:
    owner_id = uuid4()
    other_id = uuid4()
    ensure_owner(owner_id, owner_id)
    with pytest.raises(HTTPException) as exc_info:
        ensure_owner(owner_id, other_id)
    assert exc_info.value.status_code == 403


def test_cross_user_isolation_across_users_and_profiles(client: TestClient) -> None:
    alice = register_user(client, email="alice-iso@example.com")
    bob = register_user(client, email="bob-iso@example.com")

    client.patch(
        "/api/v1/profiles/me",
        headers=auth_headers(alice["access_token"]),
        json={"display_name": "Alice Private"},
    )
    bob_profile = client.get("/api/v1/profiles/me", headers=auth_headers(bob["access_token"]))
    assert bob_profile.status_code == 200
    assert bob_profile.json()["display_name"] is None
