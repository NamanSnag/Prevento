import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BotanicalBackdrop } from "@/components/BotanicalBackdrop";
import { BrandHeader } from "@/components/BrandHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FormField } from "@/components/FormField";
import { formatAuthError } from "@/features/auth/errors";
import { GENDER_OPTIONS, type GenderOption } from "@/features/profile/types";
import { type UnitSystem, useAuthStore } from "@/stores/auth-store";
import { colors, radii, shadows, spacing, typography } from "@/theme";

export default function RegisterScreen() {
  const router = useRouter();
  const signUpWithPassword = useAuthStore((s) => s.signUpWithPassword);

  const [fullName, setFullName] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [gender, setGender] = useState<GenderOption | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [unitSystem, setUnitSystem] = useState<UnitSystem>("metric");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/login");
    }
  };

  const handleRegister = async () => {
    setError(null);
    const trimmedName = fullName.trim();
    if (fullName.length > 0 && trimmedName.length === 0) {
      setError("Full name cannot be blank spaces.");
      return;
    }
    if (trimmedName.length > 100) {
      setError("Full name must be 100 characters or fewer.");
      return;
    }

    let parsedBirthYear: number | null = null;
    const trimmedYear = birthYear.trim();
    if (trimmedYear.length > 0) {
      if (!/^\d{4}$/.test(trimmedYear)) {
        setError("Enter a valid 4-digit birth year (e.g. 1995).");
        return;
      }
      const yearNum = Number.parseInt(trimmedYear, 10);
      const currentYear = new Date().getUTCFullYear();
      if (yearNum < 1900 || yearNum > currentYear) {
        setError(`Birth year must be between 1900 and ${currentYear}.`);
        return;
      }
      parsedBirthYear = yearNum;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password.length > 128) {
      setError("Password must be 128 characters or fewer.");
      return;
    }

    setSubmitting(true);
    try {
      await signUpWithPassword({
        email: trimmedEmail,
        password,
        fullName: trimmedName || undefined,
        birthYear: parsedBirthYear,
        gender,
        unitSystem,
      });
    } catch (err) {
      setError(formatAuthError(err, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BotanicalBackdrop variant="topRight" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={10}
              onPress={handleBack}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
            </Pressable>
            <BrandHeader variant="compact" />
            <View style={styles.topBarSpacer} />
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Create Your Account</Text>
            <Text style={styles.subtitle}>
              Take the first step towards a healthier, happier you
            </Text>
          </View>

          <ErrorBanner message={error} />

          <FormField
            label="Full Name"
            showLabel={false}
            leftIcon="person-outline"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            placeholder="Full Name"
          />

          <FormField
            label="Birth Year"
            showLabel={false}
            leftIcon="calendar-outline"
            value={birthYear}
            onChangeText={setBirthYear}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="Birth Year (e.g. 1995)"
          />

          <View style={styles.optionBox}>
            <View style={styles.optionHeader}>
              <Ionicons name="sparkles-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.optionLabel}>Gender (Optional)</Text>
            </View>
            <View style={styles.genderOptions}>
              {GENDER_OPTIONS.map((option) => {
                const selected = gender === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() =>
                      setGender((current) => (current === option.value ? null : option.value))
                    }
                    style={[
                      styles.genderPill,
                      selected && styles.pillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        selected && styles.pillTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <FormField
            label="Email Address"
            showLabel={false}
            leftIcon="mail-outline"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="Email Address"
          />

          <FormField
            label="Password"
            showLabel={false}
            leftIcon="lock-closed-outline"
            enablePasswordToggle
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            placeholder="Password (min 8 characters)"
          />

          <View style={styles.optionBox}>
            <View style={styles.optionHeader}>
              <Ionicons name="globe-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.optionLabel}>Preferred Units</Text>
            </View>
            <View style={styles.unitOptions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: unitSystem === "metric" }}
                onPress={() => setUnitSystem("metric")}
                style={[
                  styles.unitPill,
                  unitSystem === "metric" && styles.pillSelected,
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    unitSystem === "metric" && styles.pillTextSelected,
                  ]}
                >
                  Metric (kg, ml)
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: unitSystem === "imperial" }}
                onPress={() => setUnitSystem("imperial")}
                style={[
                  styles.unitPill,
                  unitSystem === "imperial" && styles.pillSelected,
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    unitSystem === "imperial" && styles.pillTextSelected,
                  ]}
                >
                  Imperial (lb, oz)
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={submitting}
            onPress={() => void handleRegister()}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.primaryButtonPressed,
              submitting && styles.disabled,
            ]}
          >
            <Text style={styles.primaryText}>
              {submitting ? "Creating account..." : "Create Account"}
            </Text>
          </Pressable>

          <Text style={styles.privacyNote}>
            Your wellness data is protected with private account isolation.
          </Text>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/(auth)/login" style={styles.link}>
              Sign In
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceField,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topBarSpacer: {
    width: 38,
  },
  header: {
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.textSecondary,
    marginTop: 6,
  },
  optionBox: {
    backgroundColor: colors.surfaceField,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  optionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  optionLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  genderOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  genderPill: {
    flexGrow: 1,
    minWidth: "46%",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
  },
  unitOptions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  unitPill: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    paddingVertical: 10,
    alignItems: "center",
  },
  pillSelected: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandMint,
  },
  pillText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  pillTextSelected: {
    color: colors.brandDeep,
  },
  primaryButton: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radii.pill,
    paddingVertical: 15,
    alignItems: "center",
    ...shadows.cta,
  },
  primaryButtonPressed: {
    backgroundColor: colors.brandPrimaryPressed,
  },
  primaryText: {
    ...typography.button,
    color: colors.textOnBrand,
  },
  disabled: {
    opacity: 0.6,
  },
  privacyNote: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.md,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.lg,
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  link: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.brandPrimary,
  },
});
