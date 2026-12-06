/**
 * HTTP client with Bearer injection, 15s timeout, and a single-flight refresh lock
 * so concurrent 401 responses never double-submit single-use refresh tokens.
 */
import {
  clearSessionTokens,
  getAccessToken,
  getRefreshToken,
  setSessionTokens,
} from "@/lib/auth-storage";
import { getApiBaseUrl } from "@/lib/config";

const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface TokenPairPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

type SessionExpiredListener = () => void;

let onSessionExpiredListener: SessionExpiredListener | null = null;
let inFlightRefreshPromise: Promise<string | null> | null = null;

export function setOnSessionExpired(listener: SessionExpiredListener | null): void {
  onSessionExpiredListener = listener;
}

export function resetRefreshLockForTests(): void {
  inFlightRefreshPromise = null;
}

function isAccountDeactivatedDetail(message: string): boolean {
  const lowered = message.toLowerCase();
  return lowered.includes("inactive") || lowered.includes("deletion");
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError(408, "Request timed out. Please try again.");
    }
    throw new ApiError(0, "Network error. Check your connection to the server.");
  } finally {
    clearTimeout(timer);
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data?.detail === "string" && data.detail.trim().length > 0) {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const first = data.detail[0] as { msg?: unknown };
      if (typeof first?.msg === "string") {
        return first.msg;
      }
    }
  } catch {
    // Fallback to generic status message when response body is not JSON.
  }
  return `Request failed with status ${response.status}.`;
}

async function performSingleRefresh(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  const response = await fetchWithTimeout(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      await clearSessionTokens();
      onSessionExpiredListener?.();
    }
    const message = await parseErrorDetail(response);
    throw new ApiError(response.status, message);
  }

  const tokens = (await response.json()) as TokenPairPayload;
  await setSessionTokens(tokens.access_token, tokens.refresh_token);
  return tokens.access_token;
}

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = performSingleRefresh().finally(() => {
      inFlightRefreshPromise = null;
    });
  }
  return inFlightRefreshPromise;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  authenticated?: boolean;
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    method = "GET",
    body,
    authenticated = true,
    retryOnUnauthorized = true,
  } = options;

  const url = `${getApiBaseUrl()}${path}`;

  const buildHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (authenticated && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const makeInit = (token: string | null): RequestInit => ({
    method,
    headers: buildHeaders(token),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let response = await fetchWithTimeout(url, makeInit(getAccessToken()));

  if (response.status === 401 && authenticated && retryOnUnauthorized) {
    let refreshedAccess: string | null = null;
    let clearedDuringRefresh = false;
    try {
      refreshedAccess = await refreshAccessTokenSingleFlight();
    } catch (refreshErr) {
      if (
        refreshErr instanceof ApiError &&
        refreshErr.status !== 401 &&
        refreshErr.status !== 403
      ) {
        throw refreshErr;
      }
      clearedDuringRefresh = true;
      refreshedAccess = null;
    }

    if (refreshedAccess) {
      response = await fetchWithTimeout(url, makeInit(refreshedAccess));
    } else if (!clearedDuringRefresh) {
      await clearSessionTokens();
      onSessionExpiredListener?.();
    }
  }

  if (!response.ok) {
    const retryAfterHeader = response.headers.get("Retry-After");
    const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined;
    const message = await parseErrorDetail(response);

    if (response.status === 403 && authenticated && isAccountDeactivatedDetail(message)) {
      await clearSessionTokens();
      onSessionExpiredListener?.();
    }

    throw new ApiError(
      response.status,
      message,
      Number.isFinite(retryAfter) ? retryAfter : undefined
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
