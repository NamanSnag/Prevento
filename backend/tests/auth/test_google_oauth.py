"""Tests for Google OAuth 2.0 SSO, PKCE/state single-use, safe linking, and HTTP exchange."""

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.auth.models import OAuthState
from app.modules.auth.oauth_google import GoogleOAuthClient, GoogleOAuthError, GoogleUserClaims
from app.modules.auth.router import get_google_oauth_client
from app.modules.identity.models import User, UserIdentity
from tests.conftest import auth_headers, register_user


class _StubGoogleOAuthClient(GoogleOAuthClient):
    def __init__(self, claims: GoogleUserClaims | None = None, fail: bool = False) -> None:
        self._claims = claims
        self._fail = fail

    def exchange_code_for_id_token(
        self, code: str, code_verifier: str, settings: Settings
    ) -> str:
        if self._fail or code == "bad-code":
            raise GoogleOAuthError("Invalid authorization code.")
        assert code_verifier
        return "mock-google-id-token"

    def verify_id_token(self, raw_id_token: str, settings: Settings) -> GoogleUserClaims:
        if self._fail or self._claims is None:
            raise GoogleOAuthError("Token verification failed.")
        return self._claims


def test_google_login_url_uses_opaque_state_and_server_side_pkce(
    client: TestClient, db_session: Session
) -> None:
    res = client.get("/api/v1/auth/google/login")
    assert res.status_code == 200
    body = res.json()
    assert "accounts.google.com/o/oauth2/v2/auth" in body["authorization_url"]
    assert "code_challenge=" in body["authorization_url"]
    assert "code_challenge_method=S256" in body["authorization_url"]
    assert "access_type=offline" not in body["authorization_url"]

    # Opaque state must not be a JWT containing code_verifier.
    state = body["state"]
    assert "." not in state
    stored = db_session.scalar(select(OAuthState))
    assert stored is not None
    assert stored.code_verifier not in body["authorization_url"]
    assert stored.code_verifier not in state


def test_google_login_returns_503_when_unconfigured(
    test_settings: Settings, db_engine
) -> None:
    from app.main import create_app

    no_google = test_settings.model_copy(update={"GOOGLE_CLIENT_ID": ""})
    no_google_app = create_app(settings=no_google, engine=db_engine)
    with TestClient(no_google_app) as c:
        res = c.get("/api/v1/auth/google/login")
        assert res.status_code == 503


def test_google_callback_creates_verified_user_and_rejects_state_replay(
    app: FastAPI, client: TestClient, db_session: Session
) -> None:
    stub = _StubGoogleOAuthClient(
        claims=GoogleUserClaims(subject="google-sub-123", email="sso@example.com", email_verified=True)
    )
    app.dependency_overrides[get_google_oauth_client] = lambda: stub
    try:
        state = client.get("/api/v1/auth/google/login").json()["state"]

        cb = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": state},
        )
        assert cb.status_code == 200
        tokens = cb.json()
        assert tokens["access_token"]
        assert tokens["refresh_token"]

        # Single-use OAuth state cannot be replayed.
        replay = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": state},
        )
        assert replay.status_code == 401

        me = client.get("/api/v1/users/me", headers=auth_headers(tokens["access_token"]))
        assert me.status_code == 200
        assert me.json()["email"] == "sso@example.com"

        user = db_session.scalar(select(User).where(User.email == "sso@example.com"))
        assert user is not None and user.password_hash is None and user.email_verified is True
        identity = db_session.scalar(
            select(UserIdentity).where(UserIdentity.provider_subject == "google-sub-123")
        )
        assert identity is not None and identity.user_id == user.id
    finally:
        app.dependency_overrides.clear()


def test_google_callback_blocks_linking_unverified_password_account_409(
    app: FastAPI, client: TestClient, db_session: Session
) -> None:
    register_user(client, email="victim@example.com")
    stub = _StubGoogleOAuthClient(
        claims=GoogleUserClaims(
            subject="google-sub-victim", email="victim@example.com", email_verified=True
        )
    )
    app.dependency_overrides[get_google_oauth_client] = lambda: stub
    try:
        state = client.get("/api/v1/auth/google/login").json()["state"]
        cb = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": state},
        )
        assert cb.status_code == 409
        assert (
            db_session.scalar(
                select(UserIdentity).where(UserIdentity.provider_subject == "google-sub-victim")
            )
            is None
        )
    finally:
        app.dependency_overrides.clear()


def test_google_callback_links_existing_verified_user(
    app: FastAPI, client: TestClient, db_session: Session
) -> None:
    register_user(client, email="verified@example.com")
    existing = db_session.scalar(select(User).where(User.email == "verified@example.com"))
    assert existing is not None
    existing.email_verified = True
    db_session.commit()

    stub = _StubGoogleOAuthClient(
        claims=GoogleUserClaims(
            subject="google-sub-link", email="verified@example.com", email_verified=True
        )
    )
    app.dependency_overrides[get_google_oauth_client] = lambda: stub
    try:
        state = client.get("/api/v1/auth/google/login").json()["state"]
        cb = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": state},
        )
        assert cb.status_code == 200
        users = db_session.scalars(select(User).where(User.email == "verified@example.com")).all()
        assert len(users) == 1
    finally:
        app.dependency_overrides.clear()


def test_google_callback_rejects_invalid_state_and_deleted_accounts(
    app: FastAPI, client: TestClient
) -> None:
    reg = register_user(client, email="deleted-sso@example.com")
    assert client.delete("/api/v1/users/me", headers=auth_headers(reg["access_token"])).status_code == 200

    stub = _StubGoogleOAuthClient(
        claims=GoogleUserClaims(
            subject="google-sub-del", email="deleted-sso@example.com", email_verified=True
        )
    )
    app.dependency_overrides[get_google_oauth_client] = lambda: stub
    try:
        bad_state = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": "nonexistent-state"},
        )
        assert bad_state.status_code == 401

        state = client.get("/api/v1/auth/google/login").json()["state"]
        deleted_attempt = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "valid-code", "state": state},
        )
        assert deleted_attempt.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_google_verify_id_token_rejects_unverified_email_and_bad_issuer(
    test_settings: Settings, monkeypatch
) -> None:
    oauth = GoogleOAuthClient()

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.google_id_token.verify_oauth2_token",
        lambda *_args, **_kwargs: {
            "iss": "https://accounts.google.com",
            "sub": "123",
            "email": "u@example.com",
            "email_verified": False,
        },
    )
    with pytest.raises(GoogleOAuthError):
        oauth.verify_id_token("raw", test_settings)

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.google_id_token.verify_oauth2_token",
        lambda *_args, **_kwargs: {
            "iss": "https://evil.example.com",
            "sub": "123",
            "email": "u@example.com",
            "email_verified": True,
        },
    )
    with pytest.raises(GoogleOAuthError):
        oauth.verify_id_token("raw", test_settings)


def test_google_exchange_code_handles_success_and_error_responses(
    test_settings: Settings, monkeypatch
) -> None:
    oauth = GoogleOAuthClient()
    real_client = httpx.Client

    def _mock_client(handler):
        def _factory(*_args, **_kwargs):
            return real_client(transport=httpx.MockTransport(handler))

        return _factory

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.httpx.Client",
        _mock_client(lambda _req: httpx.Response(200, json={"id_token": "tok-123"})),
    )
    assert oauth.exchange_code_for_id_token("code", "verifier", test_settings) == "tok-123"

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.httpx.Client",
        _mock_client(lambda _req: httpx.Response(400, json={"error": "invalid_grant"})),
    )
    with pytest.raises(GoogleOAuthError):
        oauth.exchange_code_for_id_token("code", "verifier", test_settings)

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.httpx.Client",
        _mock_client(lambda _req: httpx.Response(200, content=b"not-json")),
    )
    with pytest.raises(GoogleOAuthError):
        oauth.exchange_code_for_id_token("code", "verifier", test_settings)

    monkeypatch.setattr(
        "app.modules.auth.oauth_google.httpx.Client",
        _mock_client(lambda _req: httpx.Response(200, json={"access_token": "no-id"})),
    )
    with pytest.raises(GoogleOAuthError):
        oauth.exchange_code_for_id_token("code", "verifier", test_settings)


def test_google_mobile_redirect_trampoline_and_open_redirect_protection(
    app: FastAPI, client: TestClient
) -> None:
    bad_redirect = client.get(
        "/api/v1/auth/google/login",
        params={"app_redirect_uri": "https://evil.example.com/steal"},
    )
    assert bad_redirect.status_code == 400

    good_login = client.get(
        "/api/v1/auth/google/login",
        params={"app_redirect_uri": "healthtrack://auth/google/callback"},
    )
    assert good_login.status_code == 200
    state = good_login.json()["state"]

    bounce = client.get(
        "/api/v1/auth/google/mobile-redirect",
        params={"code": "auth-code-xyz", "state": state},
        follow_redirects=False,
    )
    assert bounce.status_code == 302
    assert bounce.headers["location"].startswith("healthtrack://auth/google/callback?")
    assert "code=auth-code-xyz" in bounce.headers["location"]
    assert f"state={state}" in bounce.headers["location"]

    # Consumed state or error=access_denied behavior on mobile-redirect
    stub = _StubGoogleOAuthClient(
        claims=GoogleUserClaims(subject="google-mob-1", email="mob@example.com", email_verified=True)
    )
    app.dependency_overrides[get_google_oauth_client] = lambda: stub
    try:
        cb = client.post(
            "/api/v1/auth/google/callback",
            json={"code": "auth-code-xyz", "state": state},
        )
        assert cb.status_code == 200
        assert cb.json()["access_token"]
    finally:
        app.dependency_overrides.clear()

    # Consumed state must now be rejected by mobile-redirect.
    consumed_bounce = client.get(
        "/api/v1/auth/google/mobile-redirect",
        params={"code": "auth-code-xyz", "state": state},
        follow_redirects=False,
    )
    assert consumed_bounce.status_code == 400

    # User denying Google consent (?error=access_denied without code) redirects cleanly to app.
    denied_login = client.get(
        "/api/v1/auth/google/login",
        params={"app_redirect_uri": "healthtrack://auth/google/callback"},
    )
    denied_state = denied_login.json()["state"]
    denied_bounce = client.get(
        "/api/v1/auth/google/mobile-redirect",
        params={"error": "access_denied", "state": denied_state},
        follow_redirects=False,
    )
    assert denied_bounce.status_code == 302
    assert "error=access_denied" in denied_bounce.headers["location"]
    assert f"state={denied_state}" in denied_bounce.headers["location"]
