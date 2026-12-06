import React, { useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Link, useFocusEffect } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuthStore } from "@/stores/auth-store";
import { useProfileStore } from "@/stores/profile-store";
import { colors, radii, shadows, spacing, typography } from "@/theme";

const UPCOMING_TRACKERS = [
  { name: "Hydration", note: "Daily water intake & reminders", icon: "water-outline" as const },
  { name: "Meals & Nutrition", note: "Calories, macros, and AI food recognition", icon: "restaurant-outline" as const },
  { name: "Steps & Exercise", note: "Activity logs and workouts", icon: "walk-outline" as const },
  { name: "Sleep & Weight", note: "Rest duration and trend check-ins", icon: "moon-outline" as const },
  { name: "Cycle Tracking", note: "Private cycle logging (opt-in)", icon: "calendar-outline" as const },
  { name: "AI Wellness Assistant", note: "Informational lifestyle insights only", icon: "sparkles-outline" as const },
];

export default function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const profile = useProfileStore((s) => s.profile);
  const error = useProfileStore((s) => s.error);
  const syncWarning = useProfileStore((s) => s.syncWarning);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);

  useFocusEffect(
    useCallback(() => {
      void fetchProfile().catch(() => {
        // Error state is stored in useProfileStore.
      });
    }, [fetchProfile])
  );

  const greetingName = profile?.display_name ?? user?.email ?? "there";

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.greeting}>Welcome, {greetingName}</Text>
      <Text style={styles.caption}>
        Informational wellness workspace. Not a medical diagnosis tool.
      </Text>

      <ErrorBanner message={error} />
      <ErrorBanner message={syncWarning} />

      <View style={styles.summaryCard}>
        <Text style={styles.cardTitle}>Your Daily Targets</Text>
        <Text style={styles.metric}>
          Water:{" "}
          {profile?.daily_water_goal_ml != null ? `${profile.daily_water_goal_ml} ml` : "Not set"}
        </Text>
        <Text style={styles.metric}>
          Steps: {profile?.daily_step_goal != null ? `${profile.daily_step_goal}` : "Not set"}
        </Text>
        <Text style={styles.metric}>
          Calories:{" "}
          {profile?.daily_calorie_goal != null ? `${profile.daily_calorie_goal} kcal` : "Not set"}
        </Text>
        <Link href="/(protected)/profile" style={styles.link}>
          Update goals in Profile
        </Link>
      </View>

      <Text style={styles.sectionTitle}>Upcoming Modules</Text>
      {UPCOMING_TRACKERS.map((item) => (
        <View key={item.name} style={styles.moduleCard}>
          <View style={styles.moduleRow}>
            <View style={styles.moduleIconWrap}>
              <Ionicons name={item.icon} size={18} color={colors.brandPrimary} />
            </View>
            <View style={styles.moduleCopy}>
              <View style={styles.moduleHeader}>
                <Text style={styles.moduleName}>{item.name}</Text>
                <Text style={styles.badge}>Coming soon</Text>
              </View>
              <Text style={styles.moduleNote}>{item.note}</Text>
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.xl,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  greeting: {
    ...typography.title,
    color: colors.textPrimary,
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
    ...shadows.card,
  },
  cardTitle: {
    ...typography.section,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  metric: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  link: {
    marginTop: spacing.sm,
    color: colors.brandPrimary,
    fontWeight: "700",
    fontSize: 14,
  },
  sectionTitle: {
    ...typography.section,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  moduleCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  moduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  moduleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.brandMint,
    alignItems: "center",
    justifyContent: "center",
  },
  moduleCopy: {
    flex: 1,
  },
  moduleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  moduleName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  badge: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.brandDeep,
    backgroundColor: colors.brandMint,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  moduleNote: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
