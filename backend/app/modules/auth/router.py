"""Authentication HTTP routes (/api/v1/auth/*)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import get_db
from app.core.rate_limit import extract_client_ip, rate_limit
from app.modules.auth.oauth_google import GoogleOAuthClient, GoogleOAuthError
from app.modules.auth.schemas import (
    GoogleCallbackRequest,
    GoogleLoginUrlResponse,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    TokenPairResponse,
)
from app.modules.auth.service import (
    authenticate_google_callback,
    create_google_authorization_url,
    login_with_password,
    register_with_password,
    resolve_mobile_oauth_redirect,
    revoke_all_user_sessions,
    revoke_single_session,
    rotate_refresh_token,
)
from app.modules.authz.dependencies import get_app_settings, get_current_active_user
from app.modules.identity.models import User

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def get_google_oauth_client() -> GoogleOAuthClient:
    """Dependency providing GoogleOAuthClient (overridable in tests)."""
    return GoogleOAuthClient()


@router.post(
    "/register",
    response_model=TokenPairResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register with email and password",
    responses={
        409: {"description": "Email is already registered."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_register"))],
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> TokenPairResponse:
    """Register a new user with email and password."""
    return register_with_password(
        db,
        settings,
        email=str(payload.email),
        password=payload.password,
        client_ip=extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/login",
    response_model=TokenPairResponse,
    summary="Login with email and password",
    responses={
        401: {"description": "Invalid email or password."},
        403: {"description": "Account is inactive or scheduled for deletion."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_login"))],
)
def login(
    payload: LoginRequest,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> TokenPairResponse:
    """Authenticate with email and password."""
    return login_with_password(
        db,
        settings,
        email=str(payload.email),
        password=payload.password,
        client_ip=extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.get(
    "/google/login",
    response_model=GoogleLoginUrlResponse,
    summary="Get Google OAuth 2.0 authorization URL",
    responses={
        400: {"description": "Untrusted mobile redirect URI."},
        429: {"description": "Rate limit exceeded."},
        503: {"description": "Google OAuth is not configured."},
    },
    dependencies=[Depends(rate_limit("auth_google_login"))],
)
def google_login(
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    oauth_client: Annotated[GoogleOAuthClient, Depends(get_google_oauth_client)],
    app_redirect_uri: Annotated[str | None, Query(max_length=512)] = None,
) -> GoogleLoginUrlResponse:
    """Return a Google OAuth 2.0 authorization URL bound to single-use state + PKCE."""
    try:
        return create_google_authorization_url(
            db, settings, oauth_client, app_redirect_uri=app_redirect_uri
        )
    except GoogleOAuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured.",
        ) from exc


@router.get(
    "/google/mobile-redirect",
    summary="Redirect Google OAuth callback to allowlisted mobile deep link",
    responses={
        302: {"description": "Redirect to validated mobile app deep link."},
        400: {"description": "Invalid, expired, or consumed OAuth state."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_google_callback"))],
)
def google_mobile_redirect(
    state: Annotated[str, Query(min_length=1, max_length=2048)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    code: Annotated[str | None, Query(min_length=1, max_length=2048)] = None,
    error: Annotated[str | None, Query(min_length=1, max_length=128)] = None,
) -> RedirectResponse:
    """Trampoline Google's HTTPS/localhost callback to an allowlisted mobile deep link."""
    target_url = resolve_mobile_oauth_redirect(
        db, settings, state=state, code=code, error=error
    )
    return RedirectResponse(url=target_url, status_code=status.HTTP_302_FOUND)


@router.post(
    "/google/callback",
    response_model=TokenPairResponse,
    summary="Exchange Google OAuth code and state for JWT tokens",
    responses={
        401: {"description": "Invalid/replayed OAuth state or unverified Google token."},
        403: {"description": "Account is inactive or scheduled for deletion."},
        409: {"description": "Unverified password account already exists for this email."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_google_callback"))],
)
def google_callback(
    payload: GoogleCallbackRequest,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    oauth_client: Annotated[GoogleOAuthClient, Depends(get_google_oauth_client)],
) -> TokenPairResponse:
    """Exchange Google authorization code + single-use state and issue Health Track tokens."""
    return authenticate_google_callback(
        db,
        settings,
        oauth_client,
        code=payload.code,
        state=payload.state,
        client_ip=extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/refresh",
    response_model=TokenPairResponse,
    summary="Rotate refresh token",
    responses={
        401: {"description": "Invalid, expired, or reused refresh token."},
        403: {"description": "Account is inactive or scheduled for deletion."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_refresh"))],
)
def refresh(
    payload: RefreshRequest,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> TokenPairResponse:
    """Rotate a valid refresh token and detect reuse across the token family."""
    return rotate_refresh_token(
        db,
        settings,
        raw_refresh_token=payload.refresh_token,
        client_ip=extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke a single refresh session",
    responses={429: {"description": "Rate limit exceeded."}},
    dependencies=[Depends(rate_limit("auth_logout"))],
)
def logout(
    payload: LogoutRequest,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> None:
    """Revoke the submitted refresh session."""
    revoke_single_session(
        db,
        settings,
        raw_refresh_token=payload.refresh_token,
        client_ip=extract_client_ip(request),
    )


@router.post(
    "/logout-all",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke all sessions for current user",
    responses={
        401: {"description": "Missing or invalid Bearer access token."},
        403: {"description": "Account is inactive or scheduled for deletion."},
        429: {"description": "Rate limit exceeded."},
    },
    dependencies=[Depends(rate_limit("auth_logout_all"))],
)
def logout_all(
    request: Request,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> None:
    """Revoke all active refresh sessions for the authenticated user."""
    revoke_all_user_sessions(
        db,
        settings,
        user_id=current_user.id,
        client_ip=extract_client_ip(request),
    )
