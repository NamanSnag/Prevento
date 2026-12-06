# Code, Architecture, Theme, Zustand & Security Review (`ui-theme-zustand`)

**Verdict:** `Approved` *(after Step 7 fixes & re-verification)*  
**Initial Step 6 Verdict:** `Changes Requested`

**Reviewers:**
- Step 6 Audit: `reviewer` (`UI and Zustand Code Reviewer`, conversation `91617cb1-40be-48c5-a2f8-8e9d16329969`)
- Step 7 Re-Verification: `reviewer` (`UI and Zustand Re-Verifier`, conversation `3037400d-ae75-43ae-9a4a-2b6f907a1b8e`)

---

## Step 7 Re-Verification Summary (`Approved`)

All 8 findings from Step 6 were fixed and independently verified by `UI and Zustand Re-Verifier`:

1. **#1 (High) Post-signup profile sync error wiped on navigation — Resolved:** Added `syncWarning` state (`setSyncWarning`) to `useProfileStore` (`frontend/src/stores/profile-store.ts`), preserved across `fetchProfile()`, cleared on `updateProfile()` success and `clearProfile()`, set by `signUpWithPassword` on profile sync failure (`frontend/src/stores/auth-store.ts`), and rendered in both `DashboardScreen` and `ProfileScreen`.
2. **#2 (High) Zustand async races in `establishSession` and `useProfileStore` — Resolved:** `establishSession` in `auth-store.ts` now guards `clearSessionTokens()` and store updates with `get().authGeneration === opGeneration`; `useProfileStore` tracks `profileGeneration` incremented in `clearProfile()` and checked before updating state in `fetchProfile()` and `updateProfile()`.
3. **#3 (Medium) Leftover debug `console.log` in `api-client.ts` — Resolved:** Removed unconditional `console.log("URL : ", url);`.
4. **#4 (Medium) Keyboard & accessibility gaps in `ProfileScreen` and `DeleteAccountModal` — Resolved:** Wrapped `ProfileScreen` `ScrollView` in `KeyboardAvoidingView`, added `accessibilityState={{ selected: ... }}` to Weight Unit, Hydration Unit, and Activity Level chip `Pressable`s, and guarded `DeleteAccountModal` `onRequestClose` when `submitting` is `true`.
5. **#5 (Medium) Store & modal test coverage gaps — Resolved:** Expanded `auth-store.test.ts` (7 tests), `profile-store.test.ts` (3 tests), and `profile.test.tsx` (3 tests), verified with `9 suites, 25 tests passed`, `npx tsc --noEmit`, and `npx expo lint` (`TEST_REPORT.md`).
6. **#6 (Low) Production store calling `resetGoogleOAuthStateForTests()` — Resolved:** Renamed to `resetGoogleOAuthState()`.
7. **#7 (Low) Minor client validation divergence in `RegisterScreen` — Resolved:** Added `trimmedName.length > 100` and `password.length > 128` client-side checks matching backend Pydantic schemas.
8. **#8 (Low) Un-tokenized spacing/font size in `BrandHeader.tsx` — Resolved:** Replaced inline `gap: 6` and `fontSize: 17` with `spacing.xs` and `...typography.section`.

---

## Initial Step 6 Findings Archive (`Changes Requested`)

<details>
<summary>Original Step 6 findings (all resolved above)</summary>

The `preva.` theme token system (`src/theme/tokens.ts`), botanical UI components, and Zustand migration (`useAuthStore`, `useProfileStore`) are clean, well-typed, and free of hardcoded colors across `src/`. However, there are **2 High**, **3 Medium**, and **3 Low** findings involving Zustand async race/cleanup bugs, a silent error-wipe on post-signup profile sync failure, a leftover debug `console.log` in `api-client.ts`, keyboard/accessibility gaps on `ProfileScreen`, and store test coverage gaps.

---

## Findings

### High

1. **Post-signup profile sync error is immediately wiped on navigation to Dashboard/Profile**
   - **Location:** `frontend/src/stores/auth-store.ts:148-156`, `frontend/src/app/(protected)/dashboard.tsx:26-32`, `frontend/src/app/(protected)/profile.tsx:90-104`, `frontend/src/stores/profile-store.ts:26-27`
   - **What is wrong:** When `signUpWithPassword` succeeds in creating the account (`establishSession`) but `updateProfile(profilePayload)` fails, `auth-store.ts:152-154` writes `"Account created, but initial profile preferences could not be saved."` to `useProfileStore.getState().setError(...)`. Immediately after `establishSession` sets `status: "authenticated"`, Expo Router redirects to `/(protected)/dashboard`, whose `useFocusEffect` calls `fetchProfile()` (`dashboard.tsx:28`). `fetchProfile()` starts with `set({ loading: true, error: null })` (`profile-store.ts:27`), erasing the warning before the user can see it (violating `PLAN.md` Section 4.2).
   - **Impact:** Users whose initial profile preferences (`display_name`, `birth_year`, `preferred_weight_unit`, `preferred_hydration_unit`) fail to save after registration see a blank default profile with no indication that their preferences were lost.
   - **Remediation:** Track post-signup profile sync warnings separately (e.g., `syncWarning: string | null` in `useProfileStore`, not cleared by `fetchProfile()`, cleared on `clearProfile()` or successful `updateProfile()`, and rendered by `DashboardScreen`/`ProfileScreen`), or preserve non-fetch errors across initial `fetchProfile()`.

2. **Zustand async races in `establishSession` token cleanup and `useProfileStore` across sign-out/re-login**
   - **Location:** `frontend/src/stores/auth-store.ts:88-104`, `frontend/src/stores/profile-store.ts:26-54`
   - **What is wrong:**
     - In `auth-store.ts:97-103`, `establishSession` runs `await clearSessionTokens()` unconditionally in `catch` *before* checking `get().authGeneration === opGeneration`. If a newer login incremented `authGeneration` and persisted new tokens via `setSessionTokens` while the older `fetchCurrentUser()` was failing, the stale call wipes the newer session's `inMemoryAccessToken` and SecureStore `refresh_token`.
     - In `profile-store.ts:26-50`, `fetchProfile` and `updateProfile` have no generation/session guard. If `clearProfile()` runs during sign-out or session expiration while a profile fetch/update is in flight, the settling promise writes the old user's `profile` or `error` back into `useProfileStore`.
   - **Impact:** Under concurrent login/sign-out timing, valid tokens can be cleared or stale user profile/error state can leak into the store after logout or account switch.
   - **Remediation:**
     - In `auth-store.ts:97-103`, only call `await clearSessionTokens()` when `get().authGeneration === opGeneration`.
     - In `profile-store.ts`, add a `profileGeneration` counter incremented in `clearProfile()` and check `get().profileGeneration === opGeneration` before updating state in `fetchProfile` and `updateProfile`.

---

### Medium

3. **Leftover debug `console.log` on every HTTP request**
   - **Location:** `frontend/src/lib/api-client.ts:141-142`
   - **What is wrong:** `console.log("URL : ", url);` executes unconditionally on every `apiRequest` call.
   - **Impact:** Leaks API endpoint paths (and any future query parameters) into device logs in production builds and violates log-hygiene rules.
   - **Remediation:** Remove line 142 (`console.log("URL : ", url);`).

4. **Keyboard & accessibility gaps in `ProfileScreen` and `DeleteAccountModal`**
   - **Location:** `frontend/src/app/(protected)/profile.tsx:175, 214-278`, `frontend/src/components/DeleteAccountModal.tsx:27`
   - **What is wrong:**
     - `ProfileScreen` renders 6 text inputs inside `ScrollView` without `KeyboardAvoidingView` (unlike `login.tsx:65-68` and `register.tsx:96-99`), so bottom fields (`Daily Water Goal (ml)`, `Daily Step Goal`, `Daily Calorie Goal`) can be obscured by the keyboard on iOS.
     - Weight Unit, Hydration Unit, and Activity Level chip `Pressable`s (`profile.tsx:215-276`) set `accessibilityRole="button"` but omit `accessibilityState={{ selected: ... }}` (unlike `register.tsx:177, 195`).
     - `DeleteAccountModal` (`DeleteAccountModal.tsx:27`) passes `onRequestClose={onCancel}` without checking `submitting`, allowing Android hardware back press to dismiss the modal while `deleteAccount()` is in flight.
   - **Impact:** Degraded mobile form usability on iOS, incomplete screen-reader state announcement for selected chips, and inconsistent modal state during account deletion.
   - **Remediation:** Wrap `ProfileScreen` `ScrollView` in `KeyboardAvoidingView`, add `accessibilityState={{ selected: ... }}` to all chip `Pressable`s, and guard `onRequestClose={() => { if (!submitting) onCancel(); }}`.

5. **Store test coverage gaps and untested assertion in `auth-store.test.ts`**
   - **Location:** `frontend/tests/stores/auth-store.test.ts:96-108`, `frontend/tests/stores/profile-store.test.ts:27-41`, `frontend/tests/features/profile/profile.test.tsx:74-157`
   - **What is wrong:**
     - `auth-store.test.ts:96-108` is titled `"resets auth and profile stores on signOutAllDevices and handleSessionExpired"` but never calls `handleSessionExpired()`.
     - `auth-store.test.ts` lacks tests for: `bootstrap` vs `establishSession` `authGeneration` race, `signUpWithPassword` profile PATCH failure behavior, `signOut`, `deleteAccount`, `signInWithGoogle`, and `completeGoogleCallback`.
     - `profile-store.test.ts` only tests the happy path (no error-path or stale-write-after-`clearProfile` tests).
     - `profile.test.tsx` does not test `DeleteAccountModal` error rendering when `deleteAccount()` rejects.
   - **Impact:** Regressions in auth/profile store races, session expiration resets, and signup warning recovery can slip through undetected.
   - **Remediation:** Add explicit tests for `handleSessionExpired()`, `authGeneration` races, `signUpWithPassword` partial failure, `signOut`/`deleteAccount`, `useProfileStore` error/race paths, and `DeleteAccountModal` failure handling.

---

### Low

6. **Production store calls a function named `resetGoogleOAuthStateForTests()`**
   - **Location:** `frontend/src/stores/auth-store.ts:16, 182, 190, 197`, `frontend/src/features/auth/google-oauth.ts:21`
   - **What is wrong:** `signOut`, `signOutAllDevices`, and `deleteAccount` invoke `resetGoogleOAuthStateForTests()`.
   - **Impact:** Confusing naming suggests test-only code is running in production.
   - **Remediation:** Rename to `resetGoogleOAuthState()` in `google-oauth.ts` and update call sites/tests.

7. **Minor client validation divergence in `RegisterScreen` vs backend schemas**
   - **Location:** `frontend/src/app/(auth)/register.tsx:45-49, 72` (cf. `frontend/src/features/profile/validation.ts:68`, `backend/app/modules/profiles/schemas.py:19`, `backend/app/modules/auth/schemas.py:10`)
   - **What is wrong:** `RegisterScreen` checks blank spaces for `Full Name` and min length (`8`) for `Password`, but omits `trimmedName.length > 100` and `password.length > 128` client-side checks (falling back to backend `422`).
   - **Remediation:** Add `trimmedName.length > 100` (and optional `password.length > 128`) check in `RegisterScreen` for consistent UX.

8. **Minor un-tokenized spacing/font size in `BrandHeader.tsx`**
   - **Location:** `frontend/src/components/BrandHeader.tsx:51, 85`
   - **What is wrong:** Uses `gap: 6` and `fontSize: 17` inline instead of `spacing` / `typography` tokens (all colors across `src/` properly use `tokens.ts`).
   - **Remediation:** Align with `spacing` / `typography` tokens if desired.

---

## Verified Positives
- **Theme uniformity:** All components and screens under `frontend/src/` use `@/theme` tokens with zero hardcoded hex colors.
- **Offline token preservation & security boundaries:** `bootstrap()` preserves SecureStore `refresh_token` on transient network/timeout errors (`0`/`408`), `api-client.ts` enforces single-flight `401` refresh and clears tokens on deactivated-account `403`, `google-oauth.ts` validates CSRF `state` and prevents duplicate exchanges, and `profile/validation.ts` never sends `user_id`.
- **Unit & clinical safety framing:** `DashboardScreen` and `ProfileScreen` display `ml` accurately matching backend `daily_water_goal_ml`, `RegisterScreen` maps `Metric (kg, ml)` / `Imperial (lb, oz)` accurately to `preferred_weight_unit` / `preferred_hydration_unit`, and `DashboardScreen` preserves the non-diagnostic informational wellness disclaimer.
