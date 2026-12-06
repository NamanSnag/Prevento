/**
 * Zustand global store for authentication, session bootstrap, Google SSO, and account lifecycle.
 */
import { create } from "zustand";

import {
  deleteCurrentAccount,
  fetchCurrentUser,
  loginWithPassword,
  logoutAllSessions,
  logoutSession,
  registerWithPassword,
} from "@/features/auth/api";
import {
  exchangeGoogleCallbackSingleFlight,
  resetGoogleOAuthState,
  startGoogleSignIn,
} from "@/features/auth/google-oauth";
import type {
  AccountDeletionResponse,
  TokenPairResponse,
  UserMeResponse,
} from "@/features/auth/types";
import type { GenderOption, ProfileUpdatePayload } from "@/features/profile/types";
import { ApiError, refreshAccessTokenSingleFlight } from "@/lib/api-client";
import {
  clearSessionTokens,
  getRefreshToken,
  setSessionTokens,
} from "@/lib/auth-storage";
import { useProfileStore } from "@/stores/profile-store";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export type UnitSystem = "metric" | "imperial";

export interface SignUpInput {
  email: string;
  password: string;
  fullName?: string;
  birthYear?: number | null;
  gender?: GenderOption | null;
  unitSystem?: UnitSystem;
}

export interface AuthStoreState {
  status: AuthStatus;
  user: UserMeResponse | null;
  authGeneration: number;
  bootstrap: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (input: SignUpInput) => Promise<void>;
  signInWithGoogle: () => Promise<"success" | "cancelled">;
  completeGoogleCallback: (code: string, state: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutAllDevices: () => Promise<void>;
  deleteAccount: () => Promise<AccountDeletionResponse>;
  handleSessionExpired: () => void;
}

function buildInitialProfilePayload(input: SignUpInput): ProfileUpdatePayload | null {
  const payload: ProfileUpdatePayload = {};
  const trimmedName = input.fullName?.trim();
  if (trimmedName) {
    payload.display_name = trimmedName;
  }
  if (input.birthYear != null) {
    payload.birth_year = input.birthYear;
  }
  if (input.gender != null) {
    payload.gender = input.gender;
  }
  if (input.unitSystem === "imperial") {
    payload.preferred_weight_unit = "lb";
    payload.preferred_hydration_unit = "oz";
  } else if (input.unitSystem === "metric") {
    payload.preferred_weight_unit = "kg";
    payload.preferred_hydration_unit = "ml";
  }
  return Object.keys(payload).length > 0 ? payload : null;
}

export const useAuthStore = create<AuthStoreState>((set, get) => {
  const resetSessionState = () => {
    useProfileStore.getState().clearProfile();
    set((state) => ({
      status: "unauthenticated",
      user: null,
      authGeneration: state.authGeneration + 1,
    }));
  };

  const establishSession = async (tokens: TokenPairResponse): Promise<void> => {
    const opGeneration = get().authGeneration + 1;
    set({ authGeneration: opGeneration });
    await setSessionTokens(tokens.access_token, tokens.refresh_token);
    try {
      const currentUser = await fetchCurrentUser();
      if (get().authGeneration === opGeneration) {
        set({ user: currentUser, status: "authenticated" });
      }
    } catch (err) {
      if (get().authGeneration === opGeneration) {
        await clearSessionTokens();
        set({ user: null, status: "unauthenticated" });
      }
      throw err;
    }
  };

  return {
    status: "loading",
    user: null,
    authGeneration: 0,

    handleSessionExpired: () => {
      resetSessionState();
    },

    bootstrap: async () => {
      const bootGeneration = get().authGeneration;
      try {
        const refreshed = await refreshAccessTokenSingleFlight();
        if (get().authGeneration !== bootGeneration) return;
        if (!refreshed) {
          set({ user: null, status: "unauthenticated" });
          return;
        }
        const currentUser = await fetchCurrentUser();
        if (get().authGeneration === bootGeneration) {
          set({ user: currentUser, status: "authenticated" });
        }
      } catch (err) {
        if (get().authGeneration !== bootGeneration) return;
        // Preserve SecureStore refresh_token on transient offline/timeout errors (0 / 408).
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await clearSessionTokens();
        }
        set({ user: null, status: "unauthenticated" });
      }
    },

    signInWithPassword: async (email, password) => {
      const tokens = await loginWithPassword(email, password);
      await establishSession(tokens);
    },

    signUpWithPassword: async (input) => {
      const tokens = await registerWithPassword(input.email, input.password);
      await establishSession(tokens);
      const profilePayload = buildInitialProfilePayload(input);
      if (profilePayload) {
        try {
          await useProfileStore.getState().updateProfile(profilePayload);
        } catch {
          // Account creation succeeded; user can review/save profile on the Profile tab.
          useProfileStore
            .getState()
            .setSyncWarning("Account created, but initial profile preferences could not be saved.");
        }
      }
    },

    signInWithGoogle: async () => {
      const outcome = await startGoogleSignIn();
      if (outcome.status === "cancelled") {
        return "cancelled";
      }
      await establishSession(outcome.tokens);
      return "success";
    },

    completeGoogleCallback: async (code, state) => {
      const tokens = await exchangeGoogleCallbackSingleFlight(code, state);
      await establishSession(tokens);
    },

    signOut: async () => {
      const refreshToken = await getRefreshToken();
      try {
        if (refreshToken) {
          await logoutSession(refreshToken);
        }
      } catch {
        // Clear local session regardless of network failure during sign-out.
      } finally {
        resetGoogleOAuthState();
        await clearSessionTokens();
        resetSessionState();
      }
    },

    signOutAllDevices: async () => {
      await logoutAllSessions();
      resetGoogleOAuthState();
      await clearSessionTokens();
      resetSessionState();
    },

    deleteAccount: async () => {
      const confirmation = await deleteCurrentAccount();
      resetGoogleOAuthState();
      await clearSessionTokens();
      resetSessionState();
      return confirmation;
    },
  };
});
