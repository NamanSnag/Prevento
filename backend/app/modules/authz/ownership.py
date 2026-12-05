"""Resource ownership enforcement helper for user-scoped health records."""

from uuid import UUID

from fastapi import HTTPException, status


def ensure_owner(resource_user_id: UUID, current_user_id: UUID) -> None:
    """Reject access when a resource does not belong to the authenticated user."""
    if resource_user_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this resource.",
        )
