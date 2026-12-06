import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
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
import { useAuthStore } from "@/stores/auth-store";
import { colors, radii, shadows, spacing, typography } from "@/theme";

export default function LoginScreen() {
  const signInWithPassword = useAuthStore((s) => s.signInWithPassword);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);

  const [emailFormOpen, setEmailFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithPassword(trimmedEmail, password);
    } catch (err) {
      setError(formatAuthError(err, "Unable to sign in."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatAuthError(err, "Google sign-in failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.hero}>
            <BotanicalBackdrop variant="hero" />
            <View style={styles.heroBadge}>
              <Ionicons name="shield-checkmark-outline" size={14} color={colors.brandDeep} />
              <Text style={styles.heroBadgeText}>Private Wellness Companion</Text>
            </View>
            <BrandHeader variant="hero" showTagline />
          </View>

          <View style={styles.sheet}>
            <BotanicalBackdrop variant="bottomCorners" />

            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to continue your wellness journey
            </Text>

            <ErrorBanner message={error} />

            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => void handleGoogle()}
              style={({ pressed }) => [
                styles.socialButton,
                pressed && styles.buttonPressed,
                submitting && styles.disabled,
              ]}
            >
              <Ionicons name="logo-google" size={18} color={colors.googleBlue} />
              <Text style={styles.socialButtonText}>Continue with Google</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: emailFormOpen }}
              disabled={submitting}
              onPress={() => {
                setError(null);
                setEmailFormOpen((open) => !open);
              }}
              style={({ pressed }) => [
                styles.socialButton,
                emailFormOpen && styles.emailToggleActive,
                pressed && styles.buttonPressed,
                submitting && styles.disabled,
              ]}
            >
              <Ionicons name="mail-outline" size={19} color={colors.textPrimary} />
              <Text style={styles.socialButtonText}>Sign in with Email</Text>
            </Pressable>

            {emailFormOpen ? (
              <View style={styles.emailForm}>
                <FormField
                  label="Email"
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
                  autoComplete="password"
                  placeholder="Password"
                />

                <Pressable
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={() => void handleLogin()}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.primaryButtonPressed,
                    submitting && styles.disabled,
                  ]}
                >
                  <Text style={styles.primaryText}>
                    {submitting ? "Signing in..." : "Sign In"}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.footer}>
              <Text style={styles.footerText}>Don&apos;t have an account? </Text>
              <Link href="/(auth)/register" style={styles.link}>
                Register
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    backgroundColor: colors.background,
  },
  hero: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl + 8,
    minHeight: 248,
    justifyContent: "space-between",
    backgroundColor: colors.background,
  },
  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginBottom: spacing.lg,
  },
  heroBadgeText: {
    ...typography.caption,
    color: colors.brandDeep,
    fontWeight: "600",
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxxl,
    ...shadows.sheet,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.textSecondary,
    marginTop: 6,
    marginBottom: spacing.xl,
  },
  socialButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
  },
  emailToggleActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandMint,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.lg,
    gap: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.label,
    color: colors.textMuted,
  },
  emailForm: {
    marginTop: spacing.lg,
  },
  primaryButton: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radii.pill,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: spacing.xs,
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
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.xxl,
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
