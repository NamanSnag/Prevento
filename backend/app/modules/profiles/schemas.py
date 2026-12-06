"""Pydantic v2 schemas for user health profiles."""

from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

WeightUnit = Literal["kg", "lb"]
HydrationUnit = Literal["ml", "oz"]
ActivityLevel = Literal["sedentary", "light", "moderate", "active", "very_active"]
GenderOption = Literal["female", "male", "non_binary", "prefer_not_to_say"]


class ProfileUpdateRequest(BaseModel):
    """Partial profile update payload; rejects client-supplied user_id or extra fields."""

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, min_length=1, max_length=100)
    birth_year: int | None = Field(default=None, ge=1900)
    gender: GenderOption | None = None
    height_cm: float | None = Field(default=None, ge=30.0, le=300.0)
    preferred_weight_unit: WeightUnit | None = None
    preferred_hydration_unit: HydrationUnit | None = None
    activity_level: ActivityLevel | None = None
    daily_water_goal_ml: int | None = Field(default=None, ge=100, le=20000)
    daily_step_goal: int | None = Field(default=None, ge=100, le=200000)
    daily_calorie_goal: int | None = Field(default=None, ge=500, le=15000)
    period_tracking_enabled: bool | None = None

    @field_validator("display_name")
    @classmethod
    def validate_display_name_not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("display_name cannot be blank.")
        return stripped

    @field_validator("birth_year")
    @classmethod
    def validate_birth_year_not_future(cls, value: int | None) -> int | None:
        if value is not None and value > datetime.now(UTC).year:
            raise ValueError("birth_year cannot be in the future.")
        return value


class ProfileResponse(BaseModel):
    """Authenticated user health profile response."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    display_name: str | None
    birth_year: int | None
    gender: GenderOption | None
    height_cm: float | None
    preferred_weight_unit: WeightUnit
    preferred_hydration_unit: HydrationUnit
    activity_level: ActivityLevel | None
    daily_water_goal_ml: int | None
    daily_step_goal: int | None
    daily_calorie_goal: int | None
    period_tracking_enabled: bool
    created_at: datetime
    updated_at: datetime
