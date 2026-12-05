"""User health profile HTTP routes (/api/v1/profiles/me)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import get_db
from app.core.rate_limit import extract_client_ip
from app.modules.audit.service import record_audit_event
from app.modules.authz.dependencies import get_app_settings, get_current_active_user
from app.modules.identity.models import User
from app.modules.profiles.models import UserProfile
from app.modules.profiles.schemas import ProfileResponse, ProfileUpdateRequest
from app.modules.profiles.service import get_or_create_profile, update_profile

router = APIRouter(prefix="/api/v1/profiles", tags=["profiles"])


@router.get("/me", response_model=ProfileResponse)
def read_my_profile(
    request: Request,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> UserProfile:
    """Retrieve the authenticated user's health profile."""
    profile = get_or_create_profile(db, current_user.id)
    record_audit_event(
        db,
        settings,
        event_type="profile.read",
        outcome="success",
        actor_identifier=current_user.id,
        client_ip=extract_client_ip(request),
        resource_type="profile",
    )
    db.commit()
    return profile


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdateRequest,
    request: Request,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> UserProfile:
    """Apply partial updates to the authenticated user's health profile."""
    profile = update_profile(db, current_user.id, payload)
    record_audit_event(
        db,
        settings,
        event_type="profile.update",
        outcome="success",
        actor_identifier=current_user.id,
        client_ip=extract_client_ip(request),
        resource_type="profile",
    )
    db.commit()
    return profile
