import React from "react";
import { render, waitFor } from "@testing-library/react-native";

import DashboardScreen from "@/app/(protected)/dashboard";
import * as profileApi from "@/features/profile/api";
import { useAuthStore } from "@/stores/auth-store";
import { useProfileStore } from "@/stores/profile-store";

describe("DashboardScreen (Zustand)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    useProfileStore.getState().clearProfile();
    useAuthStore.setState({
      status: "authenticated",
      user: {
        id: "u-1",
        email: "alex@example.com",
        is_active: true,
        created_at: "2026-12-05T00:00:00Z",
      },
    });
  });

  it("renders user greeting, profile goals, and upcoming modules", async () => {
    jest.spyOn(profileApi, "fetchMyProfile").mockResolvedValue({
      id: "p-1",
      user_id: "u-1",
      display_name: "Alex",
      birth_year: 1995,
      gender: null,
      height_cm: 170,
      preferred_weight_unit: "kg",
      preferred_hydration_unit: "ml",
      activity_level: "moderate",
      daily_water_goal_ml: 2500,
      daily_step_goal: 8000,
      daily_calorie_goal: 2000,
      period_tracking_enabled: false,
      created_at: "2026-12-05T00:00:00Z",
      updated_at: "2026-12-05T00:00:00Z",
    });

    const { getByText } = await render(<DashboardScreen />);

    await waitFor(() => {
      expect(getByText("Welcome, Alex")).toBeTruthy();
      expect(getByText("Water: 2500 ml")).toBeTruthy();
      expect(getByText("Steps: 8000")).toBeTruthy();
      expect(getByText("Calories: 2000 kcal")).toBeTruthy();
    });
    expect(getByText("Hydration")).toBeTruthy();
    expect(getByText("Cycle Tracking")).toBeTruthy();
  });
});
