/**
 * Mobile runtime API configuration.
 * Non-dev builds require an explicit https:// EXPO_PUBLIC_API_URL.
 */

const DEFAULT_DEV_API_URL = "http://localhost:8000";

function isDevRuntime(): boolean {
  if (typeof __DEV__ !== "undefined") {
    return __DEV__;
  }
  return process.env.NODE_ENV !== "production";
}

export function getApiBaseUrl(): string {
  const isDev = isDevRuntime();
  const rawEnv = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (!isDev && !rawEnv) {
    throw new Error("EXPO_PUBLIC_API_URL must be configured with https:// in production builds.");
  }

  const normalized = (rawEnv || DEFAULT_DEV_API_URL).replace(/\/+$/, "");
  if (!isDev && !normalized.startsWith("https://")) {
    throw new Error("EXPO_PUBLIC_API_URL must use https:// in production builds.");
  }
  if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
    throw new Error("EXPO_PUBLIC_API_URL must start with http:// or https://");
  }
  return normalized;
}
