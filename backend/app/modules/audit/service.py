"""Audit logging helper ensuring pseudonymized actor/IP hashes and zero PHI."""

from typing import Literal
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import pseudonymize_identifier
from app.modules.audit.models import AuditLog

AuditOutcome = Literal["success", "failure", "denied"]


def record_audit_event(
    db: Session,
    settings: Settings,
    *,
    event_type: str,
    outcome: AuditOutcome,
    actor_identifier: UUID | str | None = None,
    client_ip: str | None = None,
    resource_type: str | None = None,
    detail_code: str | None = None,
    commit: bool = False,
) -> AuditLog:
    """Persist an append-only audit log entry with keyed HMAC-SHA256 actor/IP hashes."""
    actor_hash = (
        pseudonymize_identifier(str(actor_identifier), settings.AUDIT_HASH_KEY)
        if actor_identifier is not None
        else None
    )
    ip_hash = (
        pseudonymize_identifier(client_ip, settings.AUDIT_HASH_KEY)
        if client_ip is not None
        else None
    )
    entry = AuditLog(
        event_type=event_type,
        actor_hash=actor_hash,
        ip_hash=ip_hash,
        outcome=outcome,
        resource_type=resource_type,
        detail_code=detail_code,
    )
    db.add(entry)
    if commit:
        db.commit()
    return entry
