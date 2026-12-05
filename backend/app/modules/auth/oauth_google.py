"""Google OAuth 2.0 authorization URL builder, code exchange, and ID token verification."""

from dataclasses import dataclass
from urllib.parse import urlencode

import httpx
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import Settings
from app.core.security import create_pkce_challenge

_GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
_GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
_VALID_GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleOAuthError(Exception):
    """Raised when Google OAuth configuration, code exchange, or token validation fails."""


@dataclass(frozen=True)
class GoogleUserClaims:
    """Verified identity claims extracted from a Google ID token."""

    subject: str
    email: str
    email_verified: bool


class GoogleOAuthClient:
    """Google OAuth 2.0 client encapsulating URL building, token exchange, and ID token checks."""

    def build_authorization_url(
        self,
        settings: Settings,
        *,
        state: str,
        code_verifier: str,
    ) -> str:
        if not settings.GOOGLE_CLIENT_ID:
            raise GoogleOAuthError("Google OAuth client ID is not configured.")
        code_challenge = create_pkce_challenge(code_verifier)
        query = urlencode(
            {
                "client_id": settings.GOOGLE_CLIENT_ID,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "code_challenge": code_challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
        return f"{_GOOGLE_AUTH_URL}?{query}"

    def exchange_code_for_id_token(
        self, code: str, code_verifier: str, settings: Settings
    ) -> str:
        if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
            raise GoogleOAuthError("Google OAuth credentials are not configured.")
        try:
            with httpx.Client(timeout=10.0) as client:
                response = client.post(
                    _GOOGLE_TOKEN_URL,
                    data={
                        "code": code,
                        "client_id": settings.GOOGLE_CLIENT_ID,
                        "client_secret": settings.GOOGLE_CLIENT_SECRET,
                        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                        "grant_type": "authorization_code",
                        "code_verifier": code_verifier,
                    },
                )
        except httpx.HTTPError as exc:
            raise GoogleOAuthError("Failed to contact Google token endpoint.") from exc

        if response.status_code != 200:
            raise GoogleOAuthError("Google token exchange was rejected.")

        try:
            payload = response.json()
        except ValueError as exc:
            raise GoogleOAuthError("Google token endpoint returned invalid JSON.") from exc

        raw_id_token = payload.get("id_token") if isinstance(payload, dict) else None
        if not raw_id_token or not isinstance(raw_id_token, str):
            raise GoogleOAuthError("Google token response did not include an id_token.")
        return raw_id_token

    def verify_id_token(self, raw_id_token: str, settings: Settings) -> GoogleUserClaims:
        if not settings.GOOGLE_CLIENT_ID:
            raise GoogleOAuthError("Google OAuth client ID is not configured.")
        try:
            claims = google_id_token.verify_oauth2_token(
                raw_id_token,
                google_requests.Request(),
                audience=settings.GOOGLE_CLIENT_ID,
            )
        except Exception as exc:
            raise GoogleOAuthError("Google ID token verification failed.") from exc

        if claims.get("iss") not in _VALID_GOOGLE_ISSUERS:
            raise GoogleOAuthError("Untrusted Google token issuer.")
        if claims.get("email_verified") is not True:
            raise GoogleOAuthError("Google account email is not verified.")

        subject = str(claims.get("sub") or "").strip()
        email = str(claims.get("email") or "").strip().lower()
        if not subject or not email:
            raise GoogleOAuthError("Google ID token is missing required subject or email claims.")

        return GoogleUserClaims(subject=subject, email=email, email_verified=True)
