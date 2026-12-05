"""Pydantic schemas for user identity responses."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class UserMeResponse(BaseModel):
    """Public-safe representation of the authenticated user."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    is_active: bool
    created_at: datetime


class AccountDeletionResponse(BaseModel):
    """Confirmation returned when a user account is soft-deleted."""

    status: str
    deleted_at: datetime
    purge_after: datetime
