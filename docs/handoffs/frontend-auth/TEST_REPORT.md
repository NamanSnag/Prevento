# Test Report: Health Track Mobile Frontend & Auth (`frontend-auth`)

- **Milestone:** `frontend-auth` (Step 5 & Step 7 Re-Verification)
- **Date:** 2026-12-05
- **Toolchains:** Node `v26.7.0`, Expo SDK `~58.1.1`, Jest + `jest-expo`, RNTL `14.1.1`, Python `3.12.15` (`uv`)

---

## 1. Execution Summary

| Command | Scope | Result |
| :--- | :--- | :--- |
| `cd frontend && npm test -- --verbose` | All 8 module-wise Jest suites (`frontend/tests/`) | **8 suites, 17 tests passed** (`1.19s`) |
| `cd frontend && npx tsc --noEmit` | Strict TypeScript typecheck | **0 errors** |
| `cd frontend && npx expo lint` | ESLint (`eslint-config-expo`) | **0 errors, 0 warnings** |
| `cd backend && uv run pytest -v` | All 11 backend module suites (incl. mobile OAuth bridge & `0002` migration) | **48 passed** (`2.07s`) |
| `cd backend && uv run ruff check app alembic tests` | Backend lint & imports | **All checks passed** |

> **Environment Scope Note:** Mobile UI, `AuthProvider`, and `api-client` tests ran in Jest (`jest-expo`) with mocked `expo-secure-store`, `expo-web-browser`, `expo-linking`, `expo-router`, and `fetch`. Live device/Expo Go simulator rendering and end-to-end Google Cloud OAuth browser sign-in were not executed in this headless shell.

---

## 2. Module-Wise Test Breakdown (`frontend/tests/`)

| Suite | Tests | Coverage Focus |
| :--- | :---: | :--- |
| `tests/lib/config.test.ts` | 1 | `getApiBaseUrl` dev `http://` allowance & non-dev `https://` enforcement |
| `tests/lib/api-client.test.ts` | 4 | Concurrent `401` single-flight refresh lock, refresh failure + missing-refresh `401` cleanup, deleted-account `403` vs ownership `403` isolation, `429`/`0`/`408` handling |
| `tests/features/auth/auth-context.test.tsx` | 2 | `AuthProvider` preserves SecureStore `refresh_token` on offline/network error (`0`), restores session on refresh success |
| `tests/features/auth/login.test.tsx` | 3 | Required field validation, `429` retry display, email trim, Google sign-in trigger |
| `tests/features/auth/register.test.tsx` | 2 | Minimum 8-char password check, `409` duplicate email surfacing |
| `tests/features/auth/google-callback.test.tsx` | 2 | `startGoogleSignIn` success/cancel/`access_denied`/mismatched-state, `GoogleCallbackScreen` forged-state CSRF rejection, repeated param array normalization, `useRef` single-use guard |
| `tests/features/profile/dashboard.test.tsx` | 1 | `DashboardScreen` greeting, profile daily targets, upcoming modules |
| `tests/features/profile/profile.test.tsx` | 2 | Profile bounds validation (blank name, numeric format, future birth year, no `user_id`), `ProfileScreen` load, `PATCH /profiles/me`, `Sign Out All Devices`, `Delete Account` confirmation modal |
