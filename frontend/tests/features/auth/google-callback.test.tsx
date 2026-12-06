import React from "react";
import { render, waitFor } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";

import GoogleCallbackScreen from "@/app/(auth)/auth/google/callback";
import * as authApi from "@/features/auth/api";
import {
  resetGoogleOAuthState,
  setPendingGoogleOAuthStateForTests,
  startGoogleSignIn,
} from "@/features/auth/google-oauth";
import { useAuthStore } from "@/stores/auth-store";

const mockedUseParams = useLocalSearchParams as jest.MockedFunction<typeof useLocalSearchParams>;
const mockedOpenAuth = WebBrowser.openAuthSessionAsync as jest.MockedFunction<
  typeof WebBrowser.openAuthSessionAsync
>;

describe("Google OAuth mobile flow and callback screen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    resetGoogleOAuthState();
  });

  it("handles startGoogleSignIn success, cancel, access_denied, and mismatched state", async () => {
    jest.spyOn(authApi, "getGoogleLoginUrl").mockResolvedValue({
      authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?state=st-1",
      state: "st-1",
    });
    const exchangeSpy = jest.spyOn(authApi, "exchangeGoogleCallback").mockResolvedValue({
      access_token: "acc",
      refresh_token: "ref",
      token_type: "bearer",
      expires_in: 900,
    });

    mockedOpenAuth.mockResolvedValueOnce({ type: "cancel" } as WebBrowser.WebBrowserAuthSessionResult);
    expect(await startGoogleSignIn()).toEqual({ status: "cancelled" });

    mockedOpenAuth.mockResolvedValueOnce({
      type: "success",
      url: "healthtrack://auth/google/callback?error=access_denied&state=st-1",
    });
    expect(await startGoogleSignIn()).toEqual({ status: "cancelled" });
    expect(exchangeSpy).not.toHaveBeenCalled();

    mockedOpenAuth.mockResolvedValueOnce({
      type: "success",
      url: "healthtrack://auth/google/callback?code=c-1&state=wrong-state",
    });
    await expect(startGoogleSignIn()).rejects.toThrow("mismatched state");

    mockedOpenAuth.mockResolvedValueOnce({
      type: "success",
      url: "healthtrack://auth/google/callback?code=c-1&state=st-1",
    });
    const outcome = await startGoogleSignIn();
    expect(outcome.status).toBe("success");
    expect(exchangeSpy).toHaveBeenCalledWith("c-1", "st-1");
  });

  it("guards callback screen against forged deep links, arrays, and duplicate execution", async () => {
    const completeGoogleCallback = jest.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ completeGoogleCallback });

    mockedUseParams.mockReturnValue({});
    const missingView = await render(<GoogleCallbackScreen />);
    expect(missingView.getByText("Missing Google authorization code or state.")).toBeTruthy();

    mockedUseParams.mockReturnValue({ error: "access_denied", state: "s" });
    const deniedView = await render(<GoogleCallbackScreen />);
    expect(deniedView.getByText("Google sign-in was cancelled.")).toBeTruthy();

    setPendingGoogleOAuthStateForTests("state-123");
    mockedUseParams.mockReturnValue({
      code: ["code-123", "extra"],
      state: ["state-123"],
    } as unknown as Record<string, string>);
    const { rerender } = await render(<GoogleCallbackScreen />);
    await rerender(<GoogleCallbackScreen />);

    await waitFor(() => {
      expect(completeGoogleCallback).toHaveBeenCalledTimes(1);
    });
    expect(completeGoogleCallback).toHaveBeenCalledWith("code-123", "state-123");
  });
});
