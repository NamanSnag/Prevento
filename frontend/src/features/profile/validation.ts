/**
 * Client-side validation mirroring backend ProfileUpdateRequest bounds.
 */
import type {
  ActivityLevel,
  GenderOption,
  HydrationUnit,
  ProfileUpdatePayload,
  WeightUnit,
} from "@/features/profile/types";

export interface ProfileFormValues {
  displayName: string;
  birthYear: string;
  gender: GenderOption | null;
  heightCm: string;
  preferredWeightUnit: WeightUnit;
  preferredHydrationUnit: HydrationUnit;
  activityLevel: ActivityLevel | null;
  dailyWaterGoalMl: string;
  dailyStepGoal: string;
  dailyCalorieGoal: string;
  periodTrackingEnabled: boolean;
}

function parseOptionalInt(
  raw: string,
  fieldLabel: string,
  min: number,
  max: number
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (!/^-?\d+$/.test(trimmed)) {
    return { value: null, error: `${fieldLabel} must be a whole number.` };
  }
  const num = Number.parseInt(trimmed, 10);
  if (num < min || num > max) {
    return { value: null, error: `${fieldLabel} must be between ${min} and ${max}.` };
  }
  return { value: num };
}

function parseOptionalFloat(
  raw: string,
  fieldLabel: string,
  min: number,
  max: number
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { value: null, error: `${fieldLabel} must be a valid number.` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { value: null, error: `${fieldLabel} must be between ${min} and ${max}.` };
  }
  return { value: num };
}

export function validateAndBuildProfilePayload(
  form: ProfileFormValues
): { payload?: ProfileUpdatePayload; error?: string } {
  const currentYear = new Date().getUTCFullYear();
  const trimmedName = form.displayName.trim();
  if (form.displayName.length > 0 && trimmedName.length === 0) {
    return { error: "Display name cannot be blank spaces." };
  }
  if (trimmedName.length > 100) {
    return { error: "Display name must be 100 characters or fewer." };
  }

  const birthYear = parseOptionalInt(form.birthYear, "Birth year", 1900, currentYear);
  if (birthYear.error) return { error: birthYear.error };

  const heightCm = parseOptionalFloat(form.heightCm, "Height (cm)", 30, 300);
  if (heightCm.error) return { error: heightCm.error };

  const waterGoal = parseOptionalInt(form.dailyWaterGoalMl, "Daily water goal (ml)", 100, 20000);
  if (waterGoal.error) return { error: waterGoal.error };

  const stepGoal = parseOptionalInt(form.dailyStepGoal, "Daily step goal", 100, 200000);
  if (stepGoal.error) return { error: stepGoal.error };

  const calorieGoal = parseOptionalInt(form.dailyCalorieGoal, "Daily calorie goal", 500, 15000);
  if (calorieGoal.error) return { error: calorieGoal.error };

  return {
    payload: {
      display_name: trimmedName.length > 0 ? trimmedName : null,
      birth_year: birthYear.value,
      gender: form.gender,
      height_cm: heightCm.value,
      preferred_weight_unit: form.preferredWeightUnit,
      preferred_hydration_unit: form.preferredHydrationUnit,
      activity_level: form.activityLevel,
      daily_water_goal_ml: waterGoal.value,
      daily_step_goal: stepGoal.value,
      daily_calorie_goal: calorieGoal.value,
      period_tracking_enabled: form.periodTrackingEnabled,
    },
  };
}
