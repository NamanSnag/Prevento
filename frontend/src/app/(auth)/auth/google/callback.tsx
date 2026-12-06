import React, { useEffect, useRef, useState } from "react";
import { Link, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuthStore } from "@/stores/auth-store";
import { colors, spacing } from "@/theme";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function GoogleCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string | string[];
    state?: string | string[];
    error?: string | string[];
  }>();
  const code = firstParam(params.code);
  const state = firstParam(params.state);
  const oauthError = firstParam(params.error);

  const completeGoogleCallback = useAuthStore((s) => s.completeGoogleCallback);
  const [callbackError, setCallbackError] = useState<string | null>(null);
  const handledRef = useRef(false);

  const paramError = oauthError
    ? oauthError === "access_denied"
      ? "Google sign-in was cancelled."
      : `Google sign-in failed (${oauthError}).`
    : !code || !state
      ? "Missing Google authorization code or state."
      : null;
  const displayError = paramError ?? callbackError;

  useEffect(() => {
    if (handledRef.current || oauthError || !code || !state) return;
    handledRef.current = true;
    void completeGoogleCallback(code, state).catch((err) => {
      setCallbackError(err instanceof Error ? err.message : "Google authentication failed.");
    });
  }, [code, state, oauthError, completeGoogleCallback]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {displayError ? (
          <>
            <ErrorBanner message={displayError} />
            <Link href="/(auth)/login" style={styles.link}>
              Back to Sign In
            </Link>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
            <Text style={styles.text}>Completing Google sign-in...</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: spacing.xxl },
  text: { marginTop: spacing.md, fontSize: 15, color: colors.textSecondary },
  link: { color: colors.brandPrimary, fontSize: 15, fontWeight: "700", marginTop: spacing.sm },
});
