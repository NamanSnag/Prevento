"""Reusable FastAPI dependencies for resolving and validating the authenticated user."""

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import get_db
from app.core.rate_limit import extract_client_ip
from app.core.security import TokenValidationError, decode_access_token
from app.modules.audit.service import record_audit_event
from app.modules.identity.models import User
from app.modules.identity.service import get_user_by_id

_BEARER_SCHEME = HTTPBearer(
    auto_error=False,
    scheme_name="BearerAuth",
    bearerFormat="JWT",
    description="JWT access token from /api/v1/auth/login, /register, or /google/callback.",
)


def _unauthorized(detail: str = "Could not validate credentials.") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_app_settings(request: Request) -> Settings:
    """Return runtime Settings attached to app state."""
    return request.app.state.settings


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_BEARER_SCHEME)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> User:
    """Decode Bearer JWT and return the corresponding User (active check separate)."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized("Authentication credentials were not provided.")

    try:
        payload = decode_access_token(credentials.credentials, settings)
        user_id = UUID(str(payload["sub"]))
    except (TokenValidationError, ValueError) as exc:
        raise _unauthorized() from exc

    user = get_user_by_id(db, user_id)
    if user is None:
        raise _unauthorized()
    return user


def get_current_active_user(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> User:
    """Ensure the authenticated user is active and not soft-deleted."""
    if not current_user.is_active or current_user.is_deleted or current_user.deleted_at is not None:
        record_audit_event(
            db,
            settings,
            event_type="authz.access_denied",
            outcome="denied",
            actor_identifier=current_user.id,
            client_ip=extract_client_ip(request),
            resource_type="user",
            detail_code="account_deleted",
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive or scheduled for deletion.",
        )
    return current_user
