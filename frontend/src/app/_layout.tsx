import React, { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { AppLaunchOverlay } from "@/components/AppLaunchOverlay";
import { setOnSessionExpired } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth-store";

try {
  void SplashScreen.preventAutoHideAsync().catch(() => {
    // Ignore native splash errors in headless, web, or test environments.
  });
} catch {
  // Ignore when native splash module is unavailable.
}

export default function RootLayout() {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    setOnSessionExpired(() => {
      useAuthStore.getState().handleSessionExpired();
    });
    void useAuthStore.getState().bootstrap();

    return () => {
      setOnSessionExpired(null);
    };
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <AppLaunchOverlay isBootstrapping={status === "loading"} />
    </>
  );
}
