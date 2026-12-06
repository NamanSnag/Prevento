# Code, Architecture, Security, Privacy & Test Coverage Review: `frontend-auth`

- **Milestone:** `frontend-auth` (Step 6 — Code & Security Review, Step 7 Re-Verified)
- **Date:** 2026-12-05
- **Initial Verdict (Step 6):** `Changes Requested`
- **Re-Verification Verdict (Step 7):** **`Approved`**
- **Scope Reviewed:** Backend mobile OAuth bridge (`config.py`, `auth/models.py`, `auth/service.py`, `auth/router.py`, `0002_oauth_state_app_redirect.py`, tests) and React Native + Expo mobile app (`frontend/src/**`, `frontend/tests/**`, `package.json`, `app.json`, `.env.example`, `.gitignore`).

---

## Step 7 Re-Verification Summary

All **2 High**, **5 Medium**, and **1 Low** findings below were verified as cleanly resolved across the updated mobile/backend source and expanded test suites (`8` Jest suites / `17` tests passed, `tsc --noEmit` & `expo lint` clean, `48` backend Pytest tests & `ruff check` clean).

---

## Findings

### High
1. **Google OAuth deep-link callback races with `startGoogleSignIn()` and lacks client-side `state` CSRF validation** (`callback.tsx:9-25`, `google-oauth.ts:11,35-51`, `auth-context.tsx:108-123`).
2. **`AuthProvider.bootstrap()` wipes valid refresh tokens on transient network errors and can race with `establishSession`** (`auth-context.tsx:67-90`, `(auth)/_layout.tsx:6-13`).

### Medium
3. **`GET /api/v1/auth/google/mobile-redirect` returns HTTP `422` when Google redirects with `?error=access_denied` (no `code`)** (`auth/router.py:111-123`, `auth/service.py:285-312`, `google-oauth.ts:40-48`).
4. **Cleartext `http://` API URLs permitted in non-dev mobile builds & `GOOGLE_REDIRECT_URI` lacks production HTTPS guardrail** (`lib/config.ts:5-14`, `core/config.py:51,69-121`).
5. **`apiRequest` clears all session tokens on *every* `403`, conflating deleted-account `403` with ownership `403`s** (`lib/api-client.ts:160-164`).
6. **Token persistence ordering and error-handling gaps in `establishSession`, `signOutAllDevices`, and `ProfileScreen`** (`auth-context.tsx`, `auth-storage.ts`, `profile.tsx`).
7. **Missing `401` cleanup when no refresh token exists & stale `DashboardScreen` profile targets on tab switch** (`api-client.ts`, `dashboard.tsx`).

### Low
8. **Minor validation, redirect-prefix boundary hardening, `formatAuthError` deduplication, and test coverage gaps** (`auth/service.py`, `profile/validation.ts`, `profile.tsx`, `login.tsx`/`register.tsx`, `frontend/tests/`, `backend/tests/`).
