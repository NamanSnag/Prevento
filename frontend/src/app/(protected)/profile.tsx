import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { DeleteAccountModal } from "@/components/DeleteAccountModal";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FormField } from "@/components/FormField";
import {
  type ActivityLevel,
  GENDER_OPTIONS,
  type HydrationUnit,
  type ProfileResponse,
  type WeightUnit,
} from "@/features/profile/types";
import {
  type ProfileFormValues,
  validateAndBuildProfilePayload,
} from "@/features/profile/validation";
import { useAuthStore } from "@/stores/auth-store";
import { useProfileStore } from "@/stores/profile-store";
import { colors, radii, shadows, spacing, typography } from "@/theme";

const ACTIVITY_LEVELS: ActivityLevel[] = [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
];

const INITIAL_FORM: ProfileFormValues = {
  displayName: "",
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
};

function profileToForm(profile: ProfileResponse): ProfileFormValues {
  return {
    displayName: profile.display_name ?? "",
    birthYear: profile.birth_year != null ? String(profile.birth_year) : "",
    gender: profile.gender,
    heightCm: profile.height_cm != null ? String(profile.height_cm) : "",
    preferredWeightUnit: profile.preferred_weight_unit,
    preferredHydrationUnit: profile.preferred_hydration_unit,
    activityLevel: profile.activity_level,
    dailyWaterGoalMl:
      profile.daily_water_goal_ml != null ? String(profile.daily_water_goal_ml) : "",
    dailyStepGoal: profile.daily_step_goal != null ? String(profile.daily_step_goal) : "",
    dailyCalorieGoal:
      profile.daily_calorie_goal != null ? String(profile.daily_calorie_goal) : "",
    periodTrackingEnabled: profile.period_tracking_enabled,
  };
}

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const signOutAllDevices = useAuthStore((s) => s.signOutAllDevices);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);

  const profile = useProfileStore((s) => s.profile);
  const loading = useProfileStore((s) => s.loading);
  const saving = useProfileStore((s) => s.saving);
  const storeError = useProfileStore((s) => s.error);
  const syncWarning = useProfileStore((s) => s.syncWarning);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [form, setForm] = useState<ProfileFormValues>(() =>
    profile ? profileToForm(profile) : INITIAL_FORM
  );
  const [signingOut, setSigningOut] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchProfile()
      .then((loaded) => {
        if (!cancelled) {
          setForm(profileToForm(loaded));
        }
      })
      .catch(() => {
        // Error surfaced via useProfileStore.
      });
    return () => {
      cancelled = true;
    };
  }, [fetchProfile]);

  const handleSave = async () => {
    setLocalError(null);
    setSavedMessage(null);
    const { payload, error: validationError } = validateAndBuildProfilePayload(form);
    if (validationError || !payload) {
      setLocalError(validationError ?? "Invalid profile values.");
      return;
    }

    try {
      await updateProfile(payload);
      setSavedMessage("Profile saved.");
    } catch {
      // Error surfaced via useProfileStore.
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setLocalError(null);
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleSignOutAll = async () => {
    if (signingOut) return;
    setLocalError(null);
    setSigningOut(true);
    try {
      await signOutAllDevices();
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "Could not revoke all sessions. Please try again."
      );
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      setDeleteVisible(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Unable to delete account.");
      setDeleting(false);
    }
  };

  if (loading && !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.brandPrimary} />
      </View>
    );
  }

  const actionsDisabled = saving || signingOut || deleting;
  const displayedError = localError ?? storeError;

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.accountCard}>
          <Text style={styles.accountLabel}>Signed in as</Text>
          <Text style={styles.accountEmail}>{user?.email}</Text>
        </View>

        <ErrorBanner message={displayedError} />
        <ErrorBanner message={syncWarning} />
      {savedMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{savedMessage}</Text>
        </View>
      ) : null}

      <FormField
        label="Display Name"
        leftIcon="person-outline"
        value={form.displayName}
        onChangeText={(displayName) => setForm((f) => ({ ...f, displayName }))}
        placeholder="Alex"
      />
      <FormField
        label="Birth Year"
        leftIcon="calendar-outline"
        value={form.birthYear}
        onChangeText={(birthYear) => setForm((f) => ({ ...f, birthYear }))}
        keyboardType="number-pad"
        placeholder="1995"
      />

      <Text style={styles.groupLabel}>Gender (Optional)</Text>
      <View style={styles.chipRow}>
        {GENDER_OPTIONS.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: form.gender === option.value }}
            onPress={() =>
              setForm((f) => ({
                ...f,
                gender: f.gender === option.value ? null : option.value,
              }))
            }
            style={[styles.chip, form.gender === option.value && styles.chipSelected]}
          >
            <Text
              style={[
                styles.chipText,
                form.gender === option.value && styles.chipTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <FormField
        label="Height (cm)"
        leftIcon="resize-outline"
        value={form.heightCm}
        onChangeText={(heightCm) => setForm((f) => ({ ...f, heightCm }))}
        keyboardType="decimal-pad"
        placeholder="172"
      />

      <Text style={styles.groupLabel}>Weight Unit</Text>
      <View style={styles.chipRow}>
        {(["kg", "lb"] as WeightUnit[]).map((unit) => (
          <Pressable
            key={unit}
            accessibilityRole="button"
            accessibilityState={{ selected: form.preferredWeightUnit === unit }}
            onPress={() => setForm((f) => ({ ...f, preferredWeightUnit: unit }))}
            style={[styles.chip, form.preferredWeightUnit === unit && styles.chipSelected]}
          >
            <Text
              style={[
                styles.chipText,
                form.preferredWeightUnit === unit && styles.chipTextSelected,
              ]}
            >
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.groupLabel}>Hydration Unit</Text>
      <View style={styles.chipRow}>
        {(["ml", "oz"] as HydrationUnit[]).map((unit) => (
          <Pressable
            key={unit}
            accessibilityRole="button"
            accessibilityState={{ selected: form.preferredHydrationUnit === unit }}
            onPress={() => setForm((f) => ({ ...f, preferredHydrationUnit: unit }))}
            style={[styles.chip, form.preferredHydrationUnit === unit && styles.chipSelected]}
          >
            <Text
              style={[
                styles.chipText,
                form.preferredHydrationUnit === unit && styles.chipTextSelected,
              ]}
            >
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.groupLabel}>Activity Level</Text>
      <View style={styles.chipRow}>
        {ACTIVITY_LEVELS.map((level) => (
          <Pressable
            key={level}
            accessibilityRole="button"
            accessibilityState={{ selected: form.activityLevel === level }}
            onPress={() =>
              setForm((f) => ({
                ...f,
                activityLevel: f.activityLevel === level ? null : level,
              }))
            }
            style={[styles.chip, form.activityLevel === level && styles.chipSelected]}
          >
            <Text
              style={[
                styles.chipText,
                form.activityLevel === level && styles.chipTextSelected,
              ]}
            >
              {level.replace("_", " ")}
            </Text>
          </Pressable>
        ))}
      </View>

      <FormField
        label="Daily Water Goal (ml)"
        leftIcon="water-outline"
        value={form.dailyWaterGoalMl}
        onChangeText={(dailyWaterGoalMl) => setForm((f) => ({ ...f, dailyWaterGoalMl }))}
        keyboardType="number-pad"
        placeholder="2500"
      />
      <FormField
        label="Daily Step Goal"
        leftIcon="walk-outline"
        value={form.dailyStepGoal}
        onChangeText={(dailyStepGoal) => setForm((f) => ({ ...f, dailyStepGoal }))}
        keyboardType="number-pad"
        placeholder="8000"
      />
      <FormField
        label="Daily Calorie Goal"
        leftIcon="flame-outline"
        value={form.dailyCalorieGoal}
        onChangeText={(dailyCalorieGoal) => setForm((f) => ({ ...f, dailyCalorieGoal }))}
        keyboardType="number-pad"
        placeholder="2000"
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Enable Period Tracking</Text>
        <Switch
          accessibilityLabel="Enable Period Tracking"
          trackColor={{ false: colors.borderStrong, true: colors.brandPrimary }}
          value={form.periodTrackingEnabled}
          onValueChange={(periodTrackingEnabled) =>
            setForm((f) => ({ ...f, periodTrackingEnabled }))
          }
        />
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={actionsDisabled}
        onPress={() => void handleSave()}
        style={[styles.primaryButton, actionsDisabled && styles.disabled]}
      >
        <Text style={styles.primaryText}>{saving ? "Saving..." : "Save Profile"}</Text>
      </Pressable>

      <View style={styles.divider} />

      <Pressable
        accessibilityRole="button"
        disabled={actionsDisabled}
        onPress={() => void handleSignOut()}
        style={[styles.secondaryButton, actionsDisabled && styles.disabled]}
      >
        <Text style={styles.secondaryText}>Sign Out</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={actionsDisabled}
        onPress={() => void handleSignOutAll()}
        style={[styles.secondaryButton, actionsDisabled && styles.disabled]}
      >
        <Text style={styles.secondaryText}>Sign Out All Devices</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={actionsDisabled}
        onPress={() => {
          setDeleteError(null);
          setDeleteVisible(true);
        }}
        style={[styles.dangerButton, actionsDisabled && styles.disabled]}
      >
        <Text style={styles.dangerText}>Delete Account</Text>
      </Pressable>

      <DeleteAccountModal
        visible={deleteVisible}
        submitting={deleting}
        errorMessage={deleteError}
        onCancel={() => {
          setDeleteError(null);
          setDeleteVisible(false);
        }}
        onConfirm={() => void handleDeleteConfirm()}
      />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.xl,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  accountCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  accountLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  accountEmail: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: "700",
    marginTop: 2,
  },
  successBanner: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  successText: {
    color: colors.successText,
    fontWeight: "600",
  },
  groupLabel: {
    ...typography.label,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  chipTextSelected: {
    color: colors.textOnBrand,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radii.pill,
    paddingVertical: 15,
    alignItems: "center",
    ...shadows.cta,
  },
  primaryText: {
    ...typography.button,
    color: colors.textOnBrand,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xl,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 10,
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  dangerButton: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radii.pill,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
  },
  dangerText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.dangerText,
  },
  disabled: {
    opacity: 0.6,
  },
});
