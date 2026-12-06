/**
 * TypeScript contracts for user health profiles (/api/v1/profiles/me).
 */

export type WeightUnit = "kg" | "lb";
export type HydrationUnit = "ml" | "oz";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type GenderOption =
  | "female"
  | "male"
  | "non_binary"
  | "prefer_not_to_say";

export const GENDER_OPTIONS: readonly { value: GenderOption; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non_binary", label: "Non-binary" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

export interface ProfileResponse {
  id: string;
  user_id: string;
  display_name: string | null;
  birth_year: number | null;
  gender: GenderOption | null;
  height_cm: number | null;
  preferred_weight_unit: WeightUnit;
  preferred_hydration_unit: HydrationUnit;
  activity_level: ActivityLevel | null;
  daily_water_goal_ml: number | null;
  daily_step_goal: number | null;
  daily_calorie_goal: number | null;
  period_tracking_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdatePayload {
  display_name?: string | null;
  birth_year?: number | null;
  gender?: GenderOption | null;
  height_cm?: number | null;
  preferred_weight_unit?: WeightUnit;
  preferred_hydration_unit?: HydrationUnit;
  activity_level?: ActivityLevel | null;
  daily_water_goal_ml?: number | null;
  daily_step_goal?: number | null;
  daily_calorie_goal?: number | null;
  period_tracking_enabled?: boolean;
}
