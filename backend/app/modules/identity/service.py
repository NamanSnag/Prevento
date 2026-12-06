"""Identity lookup, soft-delete, and retention purge operations."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.audit.service import record_audit_event
from app.modules.auth.models import RefreshSession
from app.modules.identity.models import User, UserIdentity
from app.modules.profiles.models import UserProfile


def normalize_email(email: str) -> str:
    """Normalize email addresses consistently for lookup and uniqueness."""
    return email.strip().lower()


def get_user_by_id(db: Session, user_id: UUID) -> User | None:
    """Return a User by primary key."""
    return db.get(User, user_id)


def get_user_by_email(db: Session, email: str) -> User | None:
    """Return a User by normalized email."""
    stmt = select(User).where(User.email == normalize_email(email))
    return db.scalar(stmt)


def get_identity_by_provider_subject(
    db: Session, provider: str, provider_subject: str
) -> UserIdentity | None:
    """Return a linked external identity by provider and subject."""
    stmt = select(UserIdentity).where(
        UserIdentity.provider == provider,
        UserIdentity.provider_subject == provider_subject,
    )
    return db.scalar(stmt)


def soft_delete_user(
    db: Session,
    user: User,
    *,
    retention_days: int,
    now: datetime | None = None,
) -> User:
    """Soft-delete user and profile, schedule purge_after, and revoke all refresh sessions."""
    ts = now or datetime.now(UTC)
    user.is_active = False
    user.mark_deleted(ts)
    user.purge_after = ts + timedelta(days=retention_days)

    db.execute(
        update(UserProfile)
        .where(UserProfile.user_id == user.id, UserProfile.is_deleted.is_(False))
        .values(is_deleted=True, deleted_at=ts, updated_at=ts)
    )
    db.execute(
        update(RefreshSession)
        .where(RefreshSession.user_id == user.id, RefreshSession.revoked_at.is_(None))
        .values(revoked_at=ts)
    )
    db.flush()
    return user


def purge_expired_deleted_users(
    db: Session,
    settings: Settings,
    now: datetime | None = None,
) -> int:
    """Hard-delete soft-deleted users past retention and record non-PII audit events."""
    ts = now or datetime.now(UTC)
    expired_ids = list(
        db.scalars(
            select(User.id).where(
                User.is_deleted.is_(True),
                User.deleted_at.is_not(None),
                User.purge_after <= ts,
            )
        ).all()
    )
    if not expired_ids:
        return 0

    for uid in expired_ids:
        record_audit_event(
            db,
            settings,
            event_type="account.purge",
            outcome="success",
            actor_identifier=uid,
            resource_type="user",
            detail_code="retention_expired",
        )

    result = db.execute(delete(User).where(User.id.in_(expired_ids)))
    db.commit()
    return int(result.rowcount or 0)
