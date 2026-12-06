# Handoff Summary: Health Track Mobile Frontend & Auth (`frontend-auth`)

- **Milestone:** `frontend-auth`
- **Lifecycle Status:** Steps 4–8 Complete -> **Awaiting Step 9 Human Approval**
- **Artifacts:**
  - [PLAN.md](PLAN.md)
  - [TEST_REPORT.md](TEST_REPORT.md)
  - [REVIEW.md](REVIEW.md)
  - [FRONTEND_INTEGRATION.md](../../FRONTEND_INTEGRATION.md)

---

## 1. What Was Built

- **Expo Mobile Foundation (`frontend/`)**:
  - React Native (`0.88`) + Expo SDK `~58.1` + Expo Router (`src/app/`) + strict TypeScript + `jest-expo` + `@testing-library/react-native`.
  - App scheme `healthtrack://` in [app.json](../../../frontend/app.json), [frontend/.env.example](../../../frontend/.env.example), and gitignored `frontend/.env`.
- **HIPAA-Aligned Token & API Layer (`frontend/src/lib/`)**:
  - `config.ts`: Enforces `https://` `EXPO_PUBLIC_API_URL` in non-dev builds.
  - `auth-storage.ts`: Keeps `access_token` in memory only and `refresh_token` in hardware-backed `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
  - `api-client.ts`: 15s request timeout, single-flight `401` refresh promise lock, missing-refresh `401` cleanup, and selective `403` session wipe only on account inactivity/deletion.
- **Auth & Profile Screens (`frontend/src/features/`, `frontend/src/app/`)**:
  - `AuthProvider`: Generation-guarded bootstrap preserving SecureStore refresh tokens during offline/network errors (`0` / `408`).
  - `(auth)/login.tsx`, `(auth)/register.tsx`, `(auth)/auth/google/callback.tsx`: Email/password auth, `expo-web-browser` Google OAuth with client-side `state` validation and single-flight code exchange.
  - `(protected)/dashboard.tsx` & `(protected)/profile.tsx`: Authenticated wellness shell (`useFocusEffect` refresh), editable health profile form (`GET`/`PATCH /api/v1/profiles/me`, never sends `user_id`), `Sign Out`, `Sign Out All Devices`, and `Delete Account` confirmation modal (`DELETE /api/v1/users/me`).
- **Backend Mobile OAuth Bridge (`backend/`)**:
  - `app_redirect_uri` on `OAuthState` + Alembic migration `0002_oauth_state_app_redirect.py`, prefix-boundary validation (`ALLOWED_MOBILE_REDIRECT_PREFIXES`), production guardrails (no `exp://`, HTTPS `GOOGLE_REDIRECT_URI`), and `GET /api/v1/auth/google/mobile-redirect` supporting `code` and `error=access_denied`.

---

## 2. Verification Status

- `cd frontend && npm test -- --verbose`: **8 suites, 17 tests passed**
- `cd frontend && npx tsc --noEmit`: **0 errors**
- `cd frontend && npx expo lint`: **0 errors, 0 warnings**
- `cd backend && uv run pytest -v`: **48 passed**
- `cd backend && uv run ruff check app alembic tests`: **All checks passed**
- **Review (`REVIEW.md`)**: Step 6 raised 2 High, 5 Medium, and 1 Low items; all 8 were resolved and Step 7 re-verification returned **`Approved`**.

---

## 3. Local Run Commands

```bash
# 1. Start backend + PostgreSQL 16
docker compose up -d --build

# 2. Start Expo mobile dev server (Expo Go / simulator)
cd frontend
npx expo start
```
