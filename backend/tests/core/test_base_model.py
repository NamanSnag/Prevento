"""Tests for shared BaseModel timestamp and soft-delete fields."""

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.database import BaseModel
from app.modules.identity.models import User
from app.modules.profiles.models import UserProfile


def test_base_model_fields_and_mark_deleted(db_session: Session) -> None:
    assert issubclass(User, BaseModel)
    assert issubclass(UserProfile, BaseModel)

    user = User(email="basemodel@example.com")
    db_session.add(user)
    db_session.flush()

    profile = UserProfile(user_id=user.id, display_name="Base Test")
    db_session.add(profile)
    db_session.commit()
    db_session.refresh(profile)

    assert profile.created_at is not None
    assert profile.updated_at is not None
    assert profile.deleted_at is None
    assert profile.is_deleted is False

    first_updated_at = profile.updated_at
    profile.display_name = "Base Updated"
    db_session.commit()
    db_session.refresh(profile)
    assert profile.updated_at >= first_updated_at

    delete_ts = datetime.now(UTC)
    profile.mark_deleted(delete_ts)
    db_session.commit()
    db_session.refresh(profile)
    assert profile.is_deleted is True
    assert profile.deleted_at is not None
