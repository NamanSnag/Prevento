import {
  ApiError,
  apiRequest,
  resetRefreshLockForTests,
  setOnSessionExpired,
} from "@/lib/api-client";
import {
  clearSessionTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setSessionTokens,
} from "@/lib/auth-storage";
import { __resetSecureStoreMock } from "../setup";

function jsonResponse(status: number, body: unknown, headers?: Record<string, string>): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => headers?.[name] ?? headers?.[name.toLowerCase()] ?? null,
    } as Headers,
    json: async () => body,
  } as Response;
}

describe("api-client and SecureStore token rotation", () => {
  beforeEach(async () => {
    __resetSecureStoreMock();
    await clearSessionTokens();
    resetRefreshLockForTests();
    setOnSessionExpired(null);
    jest.restoreAllMocks();
  });

  it("serializes concurrent 401 responses into a single refresh call", async () => {
    await setSessionTokens("expired-access", "refresh-1");

    let refreshCount = 0;
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const authHeader = (init?.headers as Record<string, string> | undefined)?.Authorization;

      if (url.endsWith("/api/v1/auth/refresh")) {
        refreshCount += 1;
        expect(JSON.parse(String(init?.body))).toEqual({ refresh_token: "refresh-1" });
        return jsonResponse(200, {
          access_token: "fresh-access",
          refresh_token: "refresh-2",
          token_type: "bearer",
          expires_in: 900,
        });
      }

      if (authHeader === "Bearer expired-access") {
        return jsonResponse(401, { detail: "Token expired" });
      }
      if (authHeader === "Bearer fresh-access") {
        return jsonResponse(200, { ok: true, path: url });
      }
      return jsonResponse(500, { detail: "Unexpected auth header" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const [resA, resB] = await Promise.all([
      apiRequest<{ ok: boolean; path: string }>("/api/v1/users/me"),
      apiRequest<{ ok: boolean; path: string }>("/api/v1/profiles/me"),
    ]);

    expect(refreshCount).toBe(1);
    expect(resA.ok).toBe(true);
    expect(resB.ok).toBe(true);
    expect(getAccessToken()).toBe("fresh-access");
    expect(await getRefreshToken()).toBe("refresh-2");
  });

  it("clears tokens and notifies listener when refresh fails or no refresh token exists on 401", async () => {
    await setSessionTokens("expired-access", "revoked-refresh");
    const onExpired = jest.fn();
    setOnSessionExpired(onExpired);

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/refresh")) {
        return jsonResponse(401, { detail: "Refresh token reused" });
      }
      return jsonResponse(401, { detail: "Unauthorized" });
    }) as unknown as typeof fetch;

    await expect(apiRequest("/api/v1/users/me")).rejects.toBeInstanceOf(ApiError);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();

    // 401 with only an in-memory access token and no refresh token also clears access token.
    onExpired.mockClear();
    setAccessToken("stale-access");
    await expect(apiRequest("/api/v1/users/me")).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it("clears tokens on deleted-account 403 but preserves session on ownership 403", async () => {
    await setSessionTokens("valid-access", "valid-refresh");
    const onExpired = jest.fn();
    setOnSessionExpired(onExpired);

    globalThis.fetch = jest.fn(async () =>
      jsonResponse(403, { detail: "You do not have permission to access this resource." })
    ) as unknown as typeof fetch;

    await expect(apiRequest("/api/v1/hydration/123")).rejects.toMatchObject({ status: 403 });
    expect(onExpired).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("valid-access");

    globalThis.fetch = jest.fn(async () =>
      jsonResponse(403, { detail: "Account is inactive or scheduled for deletion." })
    ) as unknown as typeof fetch;

    await expect(apiRequest("/api/v1/profiles/me")).rejects.toMatchObject({ status: 403 });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it("surfaces Retry-After on 429, network error 0, and timeout 408", async () => {
    globalThis.fetch = jest.fn(async () =>
      jsonResponse(429, { detail: "Too many requests" }, { "Retry-After": "42" })
    ) as unknown as typeof fetch;

    await expect(
      apiRequest("/api/v1/auth/login", { method: "POST", body: {}, authenticated: false })
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 42 });

    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as unknown as typeof fetch;

    await expect(
      apiRequest("/api/v1/auth/login", { method: "POST", body: {}, authenticated: false })
    ).rejects.toMatchObject({ status: 0 });

    globalThis.fetch = jest.fn(async () => {
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }) as unknown as typeof fetch;

    await expect(
      apiRequest("/api/v1/auth/login", { method: "POST", body: {}, authenticated: false })
    ).rejects.toMatchObject({ status: 408 });
  });
});
