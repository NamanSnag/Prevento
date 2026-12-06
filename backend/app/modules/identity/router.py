"""Authenticated user identity endpoints (/api/v1/users/me)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import get_db
from app.core.rate_limit import extract_client_ip
from app.modules.audit.service import record_audit_event
from app.modules.authz.dependencies import get_app_settings, get_current_active_user
from app.modules.identity.models import User
from app.modules.identity.schemas import AccountDeletionResponse, UserMeResponse
from app.modules.identity.service import soft_delete_user

router = APIRouter(prefix="/api/v1/users", tags=["users"])


@router.get(
    "/me",
    response_model=UserMeResponse,
    summary="Get current user",
    responses={
        401: {"description": "Missing or invalid Bearer access token."},
        403: {"description": "Account is inactive or scheduled for deletion."},
    },
)
def read_current_user(
    current_user: Annotated[User, Depends(get_current_active_user)],
) -> User:
    """Return the authenticated user's identity metadata."""
    return current_user


@router.delete(
    "/me",
    response_model=AccountDeletionResponse,
    summary="Soft-delete current account",
    responses={
        401: {"description": "Missing or invalid Bearer access token."},
        403: {"description": "Account is already inactive or scheduled for deletion."},
    },
)
def delete_current_user(
    request: Request,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> AccountDeletionResponse:
    """Soft-delete the authenticated user, revoke all sessions, and schedule purge."""
    deleted_user = soft_delete_user(
        db,
        current_user,
        retention_days=settings.ACCOUNT_PURGE_RETENTION_DAYS,
    )
    record_audit_event(
        db,
        settings,
        event_type="account.soft_delete",
        outcome="success",
        actor_identifier=deleted_user.id,
        client_ip=extract_client_ip(request),
        resource_type="user",
    )
    db.commit()
    assert deleted_user.deleted_at is not None
    assert deleted_user.purge_after is not None
    return AccountDeletionResponse(
        status="scheduled_for_deletion",
        deleted_at=deleted_user.deleted_at,
        purge_after=deleted_user.purge_after,
    )
