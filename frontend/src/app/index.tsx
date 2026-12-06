import React from "react";
import { Redirect } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useAuthStore } from "@/stores/auth-store";
import { colors } from "@/theme";

export default function IndexScreen() {
  const status = useAuthStore((s) => s.status);

  if (status === "loading") {
    return <View testID="index-loading" style={styles.center} />;
  }

  if (status === "authenticated") {
    return <Redirect href="/(protected)/dashboard" />;
  }

  return <Redirect href="/(auth)/login" />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
