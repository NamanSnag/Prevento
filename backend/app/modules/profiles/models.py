"""SQLAlchemy model for user health profiles."""

from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class UserProfile(Base):
    """User wellness profile strictly owned by a single User."""

    __tablename__ = "user_profiles"
    __table_args__ = (
        CheckConstraint("preferred_weight_unit IN ('kg', 'lb')", name="ck_profile_weight_unit"),
        CheckConstraint("preferred_hydration_unit IN ('ml', 'oz')", name="ck_profile_hydration_unit"),
        CheckConstraint(
            "activity_level IS NULL OR activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')",
            name="ck_profile_activity_level",
        ),
        CheckConstraint("birth_year IS NULL OR birth_year >= 1900", name="ck_profile_birth_year"),
        CheckConstraint(
            "height_cm IS NULL OR (height_cm >= 30.0 AND height_cm <= 300.0)",
            name="ck_profile_height_cm",
        ),
        CheckConstraint(
            "daily_water_goal_ml IS NULL OR (daily_water_goal_ml >= 100 AND daily_water_goal_ml <= 20000)",
            name="ck_profile_water_goal",
        ),
        CheckConstraint(
            "daily_step_goal IS NULL OR (daily_step_goal >= 100 AND daily_step_goal <= 200000)",
            name="ck_profile_step_goal",
        ),
        CheckConstraint(
            "daily_calorie_goal IS NULL OR (daily_calorie_goal >= 500 AND daily_calorie_goal <= 15000)",
            name="ck_profile_calorie_goal",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    display_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    birth_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    preferred_weight_unit: Mapped[str] = mapped_column(String(8), default="kg", nullable=False)
    preferred_hydration_unit: Mapped[str] = mapped_column(String(8), default="ml", nullable=False)
    activity_level: Mapped[str | None] = mapped_column(String(32), nullable=True)
    daily_water_goal_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    daily_step_goal: Mapped[int | None] = mapped_column(Integer, nullable=True)
    daily_calorie_goal: Mapped[int | None] = mapped_column(Integer, nullable=True)
    period_tracking_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )
