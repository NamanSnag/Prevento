"""User health profile business logic strictly scoped to the authenticated user."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.profiles.models import UserProfile
from app.modules.profiles.schemas import ProfileUpdateRequest


def get_or_create_profile(db: Session, user_id: UUID) -> UserProfile:
    """Fetch the authenticated user's profile, creating a default record idempotently."""
    profile = db.scalar(
        select(UserProfile).where(
            UserProfile.user_id == user_id,
            UserProfile.is_deleted.is_(False),
        )
    )
    if profile is not None:
        return profile

    profile = UserProfile(user_id=user_id)
    db.add(profile)
    try:
        db.flush()
        return profile
    except IntegrityError:
        db.rollback()
        existing = db.scalar(select(UserProfile).where(UserProfile.user_id == user_id))
        if existing is None:
            raise
        return existing


def update_profile(db: Session, user_id: UUID, payload: ProfileUpdateRequest) -> UserProfile:
    """Apply validated partial updates to the authenticated user's profile."""
    profile = get_or_create_profile(db, user_id)
    for field_name, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field_name, value)
    db.flush()
    return profile
