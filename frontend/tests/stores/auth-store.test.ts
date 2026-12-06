import * as authApi from "@/features/auth/api";
import * as googleOAuth from "@/features/auth/google-oauth";
import * as profileApi from "@/features/profile/api";
import * as apiClient from "@/lib/api-client";
import {
  clearSessionTokens,
  getAccessToken,
  getRefreshToken,
  setSessionTokens,
} from "@/lib/auth-storage";
import { useAuthStore } from "@/stores/auth-store";
import { useProfileStore } from "@/stores/profile-store";
import { __resetSecureStoreMock } from "../setup";

const SAMPLE_USER = {
  id: "u-1",
  email: "alex@example.com",
  is_active: true,
  created_at: "2026-12-06T00:00:00Z",
};

const SECOND_USER = {
  id: "u-2",
  email: "jamie@example.com",
  is_active: true,
  created_at: "2026-12-06T00:00:00Z",
};

const SAMPLE_PROFILE = {
  id: "p-1",
  user_id: "u-1",
  display_name: "Alex",
  birth_year: 1995,
  gender: "non_binary" as const,
  height_cm: null,
  preferred_weight_unit: "lb" as const,
  preferred_hydration_unit: "oz" as const,
  activity_level: null,
  daily_water_goal_ml: null,
  daily_step_goal: null,
  daily_calorie_goal: null,
  period_tracking_enabled: false,
  created_at: "2026-12-06T00:00:00Z",
  updated_at: "2026-12-06T00:00:00Z",
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useAuthStore (Zustand)", () => {
  beforeEach(async () => {
    __resetSecureStoreMock();
    await clearSessionTokens();
    googleOAuth.resetGoogleOAuthState();
    jest.restoreAllMocks();
    useProfileStore.getState().clearProfile();
    useAuthStore.setState({ status: "loading", user: null, authGeneration: 0 });
  });

  it("preserves SecureStore refresh_token when bootstrap encounters offline error", async () => {
    await setSessionTokens("old-access", "persisted-refresh");
    jest
      .spyOn(apiClient, "refreshAccessTokenSingleFlight")
      .mockRejectedValue(new apiClient.ApiError(0, "Network error"));

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().user).toBeNull();
    expect(await getRefreshToken()).toBe("persisted-refresh");
  });

  it("restores authenticated session when bootstrap refresh succeeds", async () => {
    await setSessionTokens("old-access", "persisted-refresh");
    jest.spyOn(apiClient, "refreshAccessTokenSingleFlight").mockResolvedValue("new-access");
    jest.spyOn(authApi, "fetchCurrentUser").mockResolvedValue(SAMPLE_USER);

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useAuthStore.getState().user).toEqual(SAMPLE_USER);
  });

  it("prevents stale bootstrap and stale establishSession rejections from wiping newer tokens", async () => {
    const deferredRefresh = createDeferred<string | null>();
    jest
      .spyOn(apiClient, "refreshAccessTokenSingleFlight")
      .mockReturnValue(deferredRefresh.promise);

    const bootstrapPromise = useAuthStore.getState().bootstrap();

    const firstMe = createDeferred<typeof SAMPLE_USER>();
    const secondMe = createDeferred<typeof SECOND_USER>();
    jest
      .spyOn(authApi, "loginWithPassword")
      .mockResolvedValueOnce({
        access_token: "acc-1",
        refresh_token: "ref-1",
        token_type: "bearer",
        expires_in: 900,
      })
      .mockResolvedValueOnce({
        access_token: "acc-2",
        refresh_token: "ref-2",
        token_type: "bearer",
        expires_in: 900,
      });
    jest
      .spyOn(authApi, "fetchCurrentUser")
      .mockReturnValueOnce(firstMe.promise)
      .mockReturnValueOnce(secondMe.promise);

    const firstSignIn = useAuthStore.getState().signInWithPassword("alex@example.com", "pass1234");
    await Promise.resolve();

    const secondSignIn = useAuthStore.getState().signInWithPassword("jamie@example.com", "pass1234");
    secondMe.resolve(SECOND_USER);
    await secondSignIn;

    firstMe.reject(new apiClient.ApiError(401, "Stale session failed"));
    await expect(firstSignIn).rejects.toThrow("Stale session failed");

    deferredRefresh.reject(new apiClient.ApiError(401, "Bootstrap unauthorized"));
    await bootstrapPromise;

    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useAuthStore.getState().user).toEqual(SECOND_USER);
    expect(getAccessToken()).toBe("acc-2");
    expect(await getRefreshToken()).toBe("ref-2");
  });

  it("registers and applies initial profile preferences via useProfileStore", async () => {
    jest.spyOn(authApi, "registerWithPassword").mockResolvedValue({
      access_token: "acc-1",
      refresh_token: "ref-1",
      token_type: "bearer",
      expires_in: 900,
    });
    jest.spyOn(authApi, "fetchCurrentUser").mockResolvedValue(SAMPLE_USER);
    const updateSpy = jest
      .spyOn(profileApi, "updateMyProfile")
      .mockResolvedValue(SAMPLE_PROFILE);

    await useAuthStore.getState().signUpWithPassword({
      email: "alex@example.com",
      password: "StrongPass123!",
      fullName: "Alex",
      birthYear: 1995,
      gender: "non_binary",
      unitSystem: "imperial",
    });

    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(updateSpy).toHaveBeenCalledWith({
      display_name: "Alex",
      birth_year: 1995,
      gender: "non_binary",
      preferred_weight_unit: "lb",
      preferred_hydration_unit: "oz",
    });
    expect(useProfileStore.getState().profile).toEqual(SAMPLE_PROFILE);
    expect(useProfileStore.getState().syncWarning).toBeNull();
  });

  it("keeps session authenticated and preserves syncWarning when post-signup profile sync fails", async () => {
    jest.spyOn(authApi, "registerWithPassword").mockResolvedValue({
      access_token: "acc-1",
      refresh_token: "ref-1",
      token_type: "bearer",
      expires_in: 900,
    });
    jest.spyOn(authApi, "fetchCurrentUser").mockResolvedValue(SAMPLE_USER);
    const updateSpy = jest.spyOn(profileApi, "updateMyProfile").mockRejectedValue(new Error("Patch failed"));
    jest.spyOn(profileApi, "fetchMyProfile").mockResolvedValue(SAMPLE_PROFILE);

    await useAuthStore.getState().signUpWithPassword({
      email: "alex@example.com",
      password: "StrongPass123!",
      fullName: "Alex",
      gender: null,
      unitSystem: "metric",
    });

    expect(updateSpy).toHaveBeenCalledWith({
      display_name: "Alex",
      preferred_weight_unit: "kg",
      preferred_hydration_unit: "ml",
    });

    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useProfileStore.getState().syncWarning).toBe(
      "Account created, but initial profile preferences could not be saved."
    );

    // Navigating to Dashboard calls fetchProfile() and must not wipe syncWarning.
    await useProfileStore.getState().fetchProfile();
    expect(useProfileStore.getState().syncWarning).toBe(
      "Account created, but initial profile preferences could not be saved."
    );
  });

  it("completes Google signInWithGoogle (cancelled & success) and completeGoogleCallback", async () => {
    jest
      .spyOn(googleOAuth, "startGoogleSignIn")
      .mockResolvedValueOnce({ status: "cancelled" })
      .mockResolvedValueOnce({
        status: "success",
        tokens: {
          access_token: "g-acc-1",
          refresh_token: "g-ref-1",
          token_type: "bearer",
          expires_in: 900,
        },
      });
    jest.spyOn(authApi, "fetchCurrentUser").mockResolvedValue(SAMPLE_USER);

    expect(await useAuthStore.getState().signInWithGoogle()).toBe("cancelled");
    expect(useAuthStore.getState().status).toBe("loading");

    expect(await useAuthStore.getState().signInWithGoogle()).toBe("success");
    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(getAccessToken()).toBe("g-acc-1");

    jest.spyOn(googleOAuth, "exchangeGoogleCallbackSingleFlight").mockResolvedValue({
      access_token: "g-acc-2",
      refresh_token: "g-ref-2",
      token_type: "bearer",
      expires_in: 900,
    });
    jest.spyOn(authApi, "fetchCurrentUser").mockResolvedValue(SECOND_USER);

    await useAuthStore.getState().completeGoogleCallback("code-1", "state-1");
    expect(useAuthStore.getState().user).toEqual(SECOND_USER);
    expect(await getRefreshToken()).toBe("g-ref-2");
  });

  it("resets stores, OAuth state, and tokens on signOut, signOutAllDevices, deleteAccount, and handleSessionExpired", async () => {
    // 1. signOut (even when network logout fails)
    useAuthStore.setState({ status: "authenticated", user: SAMPLE_USER, authGeneration: 1 });
    useProfileStore.setState({ profile: SAMPLE_PROFILE, syncWarning: "warn" });
    await setSessionTokens("acc", "ref");
    const resetOAuthSpy = jest.spyOn(googleOAuth, "resetGoogleOAuthState");
    jest.spyOn(authApi, "logoutSession").mockRejectedValue(new Error("Offline"));

    await useAuthStore.getState().signOut();
    expect(resetOAuthSpy).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useProfileStore.getState().profile).toBeNull();
    expect(useProfileStore.getState().syncWarning).toBeNull();
    expect(await getRefreshToken()).toBeNull();

    // 2. signOutAllDevices
    useAuthStore.setState({ status: "authenticated", user: SAMPLE_USER, authGeneration: 2 });
    useProfileStore.setState({ profile: SAMPLE_PROFILE });
    await setSessionTokens("acc", "ref");
    jest.spyOn(authApi, "logoutAllSessions").mockResolvedValue(undefined);
    await useAuthStore.getState().signOutAllDevices();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useProfileStore.getState().profile).toBeNull();
    expect(await getRefreshToken()).toBeNull();

    // 3. deleteAccount
    useAuthStore.setState({ status: "authenticated", user: SAMPLE_USER, authGeneration: 3 });
    useProfileStore.setState({ profile: SAMPLE_PROFILE });
    await setSessionTokens("acc", "ref");
    const deletionPayload = {
      status: "scheduled_for_deletion" as const,
      deleted_at: "2026-12-06T00:00:00Z",
      purge_after: "2027-01-05T00:00:00Z",
    };
    jest.spyOn(authApi, "deleteCurrentAccount").mockResolvedValue(deletionPayload);
    expect(await useAuthStore.getState().deleteAccount()).toEqual(deletionPayload);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useProfileStore.getState().profile).toBeNull();
    expect(await getRefreshToken()).toBeNull();

    // 4. handleSessionExpired
    useAuthStore.setState({ status: "authenticated", user: SAMPLE_USER, authGeneration: 4 });
    useProfileStore.setState({ profile: SAMPLE_PROFILE, syncWarning: "warn" });
    useAuthStore.getState().handleSessionExpired();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().authGeneration).toBe(5);
    expect(useProfileStore.getState().profile).toBeNull();
    expect(useProfileStore.getState().syncWarning).toBeNull();
  });
});
