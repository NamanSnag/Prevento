/**
 * Secure token storage:
 * - Access token is kept strictly in memory.
 * - Refresh token is stored in hardware-backed Expo SecureStore (Keychain / Keystore).
 */
import * as SecureStore from "expo-secure-store";

const REFRESH_TOKEN_KEY = "healthtrack.refresh_token";

let inMemoryAccessToken: string | null = null;

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
  } catch {
    return null;
  }
}

export async function setSessionTokens(
  accessToken: string,
  refreshToken: string
): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, SECURE_STORE_OPTIONS);
  inMemoryAccessToken = accessToken;
}

export async function clearSessionTokens(): Promise<void> {
  inMemoryAccessToken = null;
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
  } catch {
    // Ignore storage cleanup errors on sign-out.
  }
}
