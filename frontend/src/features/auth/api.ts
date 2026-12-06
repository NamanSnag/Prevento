/**
 * Auth and user identity API calls.
 */
import { apiRequest } from "@/lib/api-client";
import type {
  AccountDeletionResponse,
  GoogleLoginUrlResponse,
  TokenPairResponse,
  UserMeResponse,
} from "@/features/auth/types";

export function registerWithPassword(
  email: string,
  password: string
): Promise<TokenPairResponse> {
  return apiRequest<TokenPairResponse>("/api/v1/auth/register", {
    method: "POST",
    body: { email, password },
    authenticated: false,
  });
}

export function loginWithPassword(
  email: string,
  password: string
): Promise<TokenPairResponse> {
  return apiRequest<TokenPairResponse>("/api/v1/auth/login", {
    method: "POST",
    body: { email, password },
    authenticated: false,
  });
}

export function getGoogleLoginUrl(
  appRedirectUri: string
): Promise<GoogleLoginUrlResponse> {
  const query = encodeURIComponent(appRedirectUri);
  return apiRequest<GoogleLoginUrlResponse>(
    `/api/v1/auth/google/login?app_redirect_uri=${query}`,
    {
      method: "GET",
      authenticated: false,
    }
  );
}

export function exchangeGoogleCallback(
  code: string,
  state: string
): Promise<TokenPairResponse> {
  return apiRequest<TokenPairResponse>("/api/v1/auth/google/callback", {
    method: "POST",
    body: { code, state },
    authenticated: false,
  });
}

export function logoutSession(refreshToken: string): Promise<void> {
  return apiRequest<void>("/api/v1/auth/logout", {
    method: "POST",
    body: { refresh_token: refreshToken },
    authenticated: false,
  });
}

export function logoutAllSessions(): Promise<void> {
  return apiRequest<void>("/api/v1/auth/logout-all", {
    method: "POST",
    authenticated: true,
  });
}

export function fetchCurrentUser(): Promise<UserMeResponse> {
  return apiRequest<UserMeResponse>("/api/v1/users/me", {
    method: "GET",
    authenticated: true,
  });
}

export function deleteCurrentAccount(): Promise<AccountDeletionResponse> {
  return apiRequest<AccountDeletionResponse>("/api/v1/users/me", {
    method: "DELETE",
    authenticated: true,
  });
}
