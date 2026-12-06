# Test Report: `preva.` Auth UI, Design Theme & Zustand Global State

- **Milestone:** `ui-theme-zustand` (Step 5 & Step 7 Fix Verification)
- **Date:** 2026-12-06
- **Toolchains:** Node `v26.7.0`, Expo SDK `~58.1.1`, Zustand `^5.1.0`, Jest + `jest-expo`, RNTL `14.1.1`

---

## 1. Execution Summary (Post-Fix Verification)

| Command | Scope | Result |
| :--- | :--- | :--- |
| `cd frontend && npm test -- --verbose` | All 9 module-wise Jest suites (`frontend/tests/`) | **9 suites, 25 tests passed** (`1.902s`) |
| `cd frontend && npx tsc --noEmit` | Strict TypeScript typecheck | **0 errors** |
| `cd frontend && npx expo lint` | ESLint (`eslint-config-expo`) | **0 errors, 0 warnings** |

> **Environment Scope Note:** Tests ran in Jest (`jest-expo`) with mocked `expo-secure-store`, `expo-web-browser`, `expo-linking`, `@expo/vector-icons`, `expo-router`, and `fetch`. Visual rendering on physical iOS/Android Expo Go clients was not executed in this headless shell.

---

## 2. Module-Wise Test Breakdown (`frontend/tests/`)

| Suite | Tests | Coverage Focus |
| :--- | :---: | :--- |
| `tests/stores/auth-store.test.ts` | 7 | Zustand `useAuthStore`: `bootstrap` offline preservation & restore, stale `bootstrap`/`establishSession` `authGeneration` race protection, `signUpWithPassword` profile sync & `syncWarning` preservation, `signInWithGoogle`, `completeGoogleCallback`, `signOut`, `signOutAllDevices`, `deleteAccount`, `handleSessionExpired` |
| `tests/stores/profile-store.test.ts` | 3 | Zustand `useProfileStore`: `fetchProfile`, `updateProfile`, `syncWarning` lifecycle, fetch/update error paths, stale-write prevention after `clearProfile` |
| `tests/lib/config.test.ts` | 1 | `getApiBaseUrl` dev vs non-dev `https://` enforcement |
| `tests/lib/api-client.test.ts` | 4 | Single-flight `401` refresh lock, refresh failure & no-refresh cleanup, deleted-account `403` vs ownership `403`, `429`/`0`/`408` handling |
| `tests/features/auth/login.test.tsx` | 2 | `preva.` Login screen: Google button trigger, expandable email form, validation, password visibility toggle, `429` error display |
| `tests/features/auth/register.test.tsx` | 2 | `preva.` Register screen: 4-digit birth year & password validation, `Full Name` + `Birth Year` + `Email` + `Password` + `Imperial (lb, oz)` submission, `409` duplicate email error |
| `tests/features/auth/google-callback.test.tsx` | 2 | `startGoogleSignIn` & `GoogleCallbackScreen` CSRF state validation, array param normalization, single-use `useRef` guard |
| `tests/features/profile/dashboard.test.tsx` | 1 | `DashboardScreen` greeting, profile daily targets from `useProfileStore`, upcoming modules |
| `tests/features/profile/profile.test.tsx` | 3 | Profile bounds validation, `ProfileScreen` load/update via `useProfileStore`, `Sign Out All Devices`, `Delete Account` confirmation, `DeleteAccountModal` error display & cancel recovery |
