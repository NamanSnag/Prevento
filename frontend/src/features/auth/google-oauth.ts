/**
 * Mobile Google OAuth 2.0 flow with client-side state CSRF validation and single-flight
 * code exchange to prevent duplicate callback races with Expo Router deep linking.
 */
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { exchangeGoogleCallback, getGoogleLoginUrl } from "@/features/auth/api";
import type { TokenPairResponse } from "@/features/auth/types";

WebBrowser.maybeCompleteAuthSession();

export type GoogleSignInOutcome =
  | { status: "success"; tokens: TokenPairResponse }
  | { status: "cancelled" };

let pendingExpectedState: string | null = null;
let inFlightExchange: { state: string; promise: Promise<TokenPairResponse> } | null = null;
const completedExchangeResults = new Map<string, TokenPairResponse>();

export function resetGoogleOAuthState(): void {
  pendingExpectedState = null;
  inFlightExchange = null;
  completedExchangeResults.clear();
}

export function setPendingGoogleOAuthStateForTests(state: string | null): void {
  pendingExpectedState = state;
}

export function parseOAuthRedirectParams(redirectUrl: string): {
  code: string | null;
  state: string | null;
  error: string | null;
} {
  try {
    const parsed = new URL(redirectUrl);
    return {
      code: parsed.searchParams.get("code"),
      state: parsed.searchParams.get("state"),
      error: parsed.searchParams.get("error"),
    };
  } catch {
    const linked = Linking.parse(redirectUrl);
    const code = typeof linked.queryParams?.code === "string" ? linked.queryParams.code : null;
    const state = typeof linked.queryParams?.state === "string" ? linked.queryParams.state : null;
    const error = typeof linked.queryParams?.error === "string" ? linked.queryParams.error : null;
    return { code, state, error };
  }
}

export async function exchangeGoogleCallbackSingleFlight(
  code: string,
  state: string
): Promise<TokenPairResponse> {
  const existingResult = completedExchangeResults.get(state);
  if (existingResult) {
    return existingResult;
  }
  if (inFlightExchange && inFlightExchange.state === state) {
    return inFlightExchange.promise;
  }
  if (!pendingExpectedState || state !== pendingExpectedState) {
    throw new Error("Google sign-in verification failed (unexpected or expired state).");
  }

  pendingExpectedState = null;
  const promise = exchangeGoogleCallback(code, state)
    .then((tokens) => {
      completedExchangeResults.set(state, tokens);
      if (completedExchangeResults.size > 10) {
        const oldestKey = completedExchangeResults.keys().next().value;
        if (oldestKey) completedExchangeResults.delete(oldestKey);
      }
      return tokens;
    })
    .finally(() => {
      if (inFlightExchange?.state === state) {
        inFlightExchange = null;
      }
    });

  inFlightExchange = { state, promise };
  return promise;
}

export async function startGoogleSignIn(): Promise<GoogleSignInOutcome> {
  const redirectUri = Linking.createURL("auth/google/callback");
  const { authorization_url: authorizationUrl, state: expectedState } =
    await getGoogleLoginUrl(redirectUri);

  pendingExpectedState = expectedState;
  const authResult = await WebBrowser.openAuthSessionAsync(authorizationUrl, redirectUri);
  if (authResult.type !== "success" || !authResult.url) {
    pendingExpectedState = null;
    return { status: "cancelled" };
  }

  const { code, state, error } = parseOAuthRedirectParams(authResult.url);
  if (error) {
    pendingExpectedState = null;
    if (error === "access_denied" && (!state || state === expectedState)) {
      return { status: "cancelled" };
    }
    throw new Error(`Google sign-in failed (${error}).`);
  }

  if (!code || !state || state !== expectedState) {
    pendingExpectedState = null;
    throw new Error("Google sign-in verification failed (missing or mismatched state).");
  }

  const tokens = await exchangeGoogleCallbackSingleFlight(code, state);
  return { status: "success", tokens };
}
