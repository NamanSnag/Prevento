import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import ProfileScreen from "@/app/(protected)/profile";
import * as profileApi from "@/features/profile/api";
import { validateAndBuildProfilePayload } from "@/features/profile/validation";
import { useAuthStore } from "@/stores/auth-store";
import { useProfileStore } from "@/stores/profile-store";

describe("Profile validation and ProfileScreen (Zustand)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    useProfileStore.getState().clearProfile();
  });

  it("validates profile bounds and never includes user_id in update payload", () => {
    const blankName = validateAndBuildProfilePayload({
      displayName: "   ",
      birthYear: "",
      gender: null,
      heightCm: "",
      preferredWeightUnit: "kg",
      preferredHydrationUnit: "ml",
      activityLevel: null,
      dailyWaterGoalMl: "",
      dailyStepGoal: "",
      dailyCalorieGoal: "",
      periodTrackingEnabled: false,
    });
    expect(blankName.error).toContain("blank");

    const badYear = validateAndBuildProfilePayload({
      displayName: "Alex",
      birthYear: String(new Date().getUTCFullYear() + 1),
      gender: "female",
      heightCm: "170",
      preferredWeightUnit: "kg",
      preferredHydrationUnit: "ml",
      activityLevel: "moderate",
      dailyWaterGoalMl: "2500",
      dailyStepGoal: "8000",
      dailyCalorieGoal: "2000",
      periodTrackingEnabled: true,
    });
    expect(badYear.error).toContain("Birth year");

    const valid = validateAndBuildProfilePayload({
      displayName: "  Alex  ",
      birthYear: "1995",
      gender: "prefer_not_to_say",
      heightCm: "172.5",
      preferredWeightUnit: "lb",
      preferredHydrationUnit: "oz",
      activityLevel: "active",
      dailyWaterGoalMl: "2600",
      dailyStepGoal: "9500",
      dailyCalorieGoal: "2100",
      periodTrackingEnabled: true,
    });
    expect(valid.error).toBeUndefined();
    expect(valid.payload).toEqual({
      display_name: "Alex",
      birth_year: 1995,
      gender: "prefer_not_to_say",
      height_cm: 172.5,
      preferred_weight_unit: "lb",
      preferred_hydration_unit: "oz",
      activity_level: "active",
      daily_water_goal_ml: 2600,
      daily_step_goal: 9500,
      daily_calorie_goal: 2100,
      period_tracking_enabled: true,
    });
    expect((valid.payload as Record<string, unknown>).user_id).toBeUndefined();
  });

  it("loads and updates profile, signs out all devices, and confirms account deletion", async () => {
    const signOutAllDevices = jest.fn().mockResolvedValue(undefined);
    const deleteAccount = jest.fn().mockResolvedValue({
      status: "scheduled_for_deletion",
      deleted_at: "2026-12-05T00:00:00Z",
      purge_after: "2027-01-04T00:00:00Z",
    });

    useAuthStore.setState({
      status: "authenticated",
      user: {
        id: "user-1",
        email: "alex@example.com",
        is_active: true,
        created_at: "2026-12-05T00:00:00Z",
      },
      signOut: jest.fn(),
      signOutAllDevices,
      deleteAccount,
    });

    jest.spyOn(profileApi, "fetchMyProfile").mockResolvedValue({
      id: "prof-1",
      user_id: "user-1",
      display_name: "Alex",
      birth_year: 1995,
      gender: "male",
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
    const updateSpy = jest.spyOn(profileApi, "updateMyProfile").mockResolvedValue({
      id: "prof-1",
      user_id: "user-1",
      display_name: "Alex Updated",
      birth_year: 1995,
      gender: "prefer_not_to_say",
      height_cm: 170,
      preferred_weight_unit: "kg",
      preferred_hydration_unit: "ml",
      activity_level: "moderate",
      daily_water_goal_ml: 2500,
      daily_step_goal: 8000,
      daily_calorie_goal: 2000,
      period_tracking_enabled: true,
      created_at: "2026-12-05T00:00:00Z",
      updated_at: "2026-12-05T00:00:00Z",
    });

    const { getByLabelText, getByRole, getByText } = await render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText("alex@example.com")).toBeTruthy();
    });

    expect(getByRole("button", { name: "Male" }).props.accessibilityState).toEqual({
      selected: true,
    });
    await fireEvent.press(getByText("Male"));
    expect(getByRole("button", { name: "Male" }).props.accessibilityState).toEqual({
      selected: false,
    });
    await fireEvent.press(getByText("Save Profile"));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy.mock.calls[0][0]).toMatchObject({ gender: null });

    await fireEvent.changeText(getByLabelText("Display Name"), "Alex Updated");
    await fireEvent.press(getByText("Prefer not to say"));
    await fireEvent(getByLabelText("Enable Period Tracking"), "valueChange", true);
    await fireEvent.press(getByText("Save Profile"));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(2);
    });
    expect(updateSpy.mock.calls[1][0]).toMatchObject({
      display_name: "Alex Updated",
      gender: "prefer_not_to_say",
      period_tracking_enabled: true,
    });
    expect((updateSpy.mock.calls[1][0] as Record<string, unknown>).user_id).toBeUndefined();

    await fireEvent.press(getByText("Sign Out All Devices"));
    await waitFor(() => {
      expect(signOutAllDevices).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Delete Account"));
    await fireEvent.press(getByText("Confirm Delete"));
    await waitFor(() => {
      expect(deleteAccount).toHaveBeenCalledTimes(1);
    });
  });

  it("shows modal error when deleteAccount rejects and keeps modal open until cancelled", async () => {
    const deleteAccount = jest.fn().mockRejectedValue(new Error("Deletion failed on server."));
    useAuthStore.setState({
      status: "authenticated",
      user: {
        id: "user-1",
        email: "alex@example.com",
        is_active: true,
        created_at: "2026-12-05T00:00:00Z",
      },
      signOut: jest.fn(),
      signOutAllDevices: jest.fn(),
      deleteAccount,
    });
    jest.spyOn(profileApi, "fetchMyProfile").mockResolvedValue({
      id: "prof-1",
      user_id: "user-1",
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

    const { getByText, queryByText } = await render(<ProfileScreen />);
    await waitFor(() => {
      expect(getByText("alex@example.com")).toBeTruthy();
    });

    await fireEvent.press(getByText("Delete Account"));
    await fireEvent.press(getByText("Confirm Delete"));

    await waitFor(() => {
      expect(getByText("Deletion failed on server.")).toBeTruthy();
    });
    expect(getByText("Cancel")).toBeTruthy();

    await fireEvent.press(getByText("Cancel"));
    await waitFor(() => {
      expect(queryByText("Deletion failed on server.")).toBeNull();
    });
  });
});
