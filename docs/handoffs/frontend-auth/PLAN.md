# Implementation Plan: Health Track Mobile Frontend & Authentication

- **Feature / Milestone:** `frontend-auth` (Mobile Application Only)
- **Status:** `Awaiting Approval` (Step 3 Gate)
- **Target Directory:** `frontend/` *(React Native + Expo + TypeScript)*
- **Small Backend Addition:** Mobile Google OAuth deep-link redirect bridge in `backend/app/modules/auth/` (keeps existing PKCE + single-use `OAuthState` intact)
- **Backend Contract:** [docs/FRONTEND_INTEGRATION.md](../../FRONTEND_INTEGRATION.md)

---

## 1. Goal & Confirmed Decisions

Build the **Health Track (`Prevento`) mobile application** in `frontend/` using **React Native + Expo (TypeScript + Expo Router + Expo SecureStore + Jest)**, connected to the FastAPI + PostgreSQL backend.

### Confirmed Decisions
1. **Platform**: Mobile application only (`iOS` & `Android` via Expo; no web-only app).
2. **Framework**: **React Native + Expo (TypeScript)** — works immediately with the installed Node `v26.7.0` / `npm 11.19.0` toolchain and tests on **Expo Go** / Jest without requiring full Xcode or Android Studio upfront.
3. **Scope**:
   - Auth screens: `Login`, `Register`, `Google OAuth 2.0` (`expo-web-browser` + deep link), and deep-link callback route.
   - Authenticated app shell: `Dashboard` (home wellness shell with placeholders for future tracker modules) and `Profile` (`GET`/`PATCH /api/v1/profiles/me`), `Logout`, `Logout All Devices`, and `Delete Account` (`DELETE /api/v1/users/me` with explicit confirmation).
4. **HIPAA-Aligned Mobile Security**:
   - `access_token` kept **in memory only**; `refresh_token` stored in **hardware-backed `expo-secure-store`** (iOS Keychain / Android EncryptedSharedPreferences with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`), never `AsyncStorage` and never logged.
   - Single-flight in-memory **refresh promise lock**: concurrent `401` calls share one `POST /api/v1/auth/refresh` request so single-use refresh tokens never trigger false reuse revocation.

### Out of Scope
- Implementing future tracker modules (hydration, meals, steps, sleep, period, nutrition, weight, exercise, AI assistant/food recognition) beyond "Coming soon" navigation/cards on the dashboard shell.
- Native IPA/APK store builds or autonomous commits/deployments.

---

## 2. Target Architecture & Directory Layout

```text
frontend/
├── package.json                       # Expo, Expo Router, SecureStore, WebBrowser, Jest + RNTL
├── app.json                           # Prevento / Health Track app metadata, scheme: "healthtrack"
├── tsconfig.json                      # Strict TypeScript config
├── babel.config.js
├── jest.config.js                     # Module-wise Jest + jest-expo config
├── .env.example                       # EXPO_PUBLIC_API_URL=http://localhost:8000
├── .env                               # Gitignored local config copied from .env.example
├── src/
│   ├── app/                           # Expo Router screens
│   │   ├── _layout.tsx                # Root AuthProvider + Stack
│   │   ├── index.tsx                  # Auth gate redirect -> /(protected)/dashboard or /(auth)/login
│   │   ├── (auth)/
│   │   │   ├── _layout.tsx
│   │   │   ├── login.tsx              # Email/password login + Continue with Google
│   │   │   ├── register.tsx           # Email/password registration + Continue with Google
│   │   │   └── auth/google/callback.tsx # Deep-link callback handler (double-submit guarded)
│   │   └── (protected)/
│   │       ├── _layout.tsx            # Protected Tabs (Dashboard, Profile) + auth guard
│   │       ├── dashboard.tsx          # Authenticated home shell & upcoming tracker cards
│   │       └── profile.tsx            # Profile editor, Logout, Logout All, Soft-Delete Account
│   ├── lib/
│   │   ├── config.ts                  # EXPO_PUBLIC_API_URL validation
│   │   ├── auth-storage.ts            # Memory access token + expo-secure-store refresh token
│   │   └── api-client.ts              # Fetch client (15s timeout, Bearer auth, single-flight refresh lock)
│   ├── features/
│   │   ├── auth/
│   │   │   ├── auth-context.tsx       # Bootstrap session, login, register, Google SSO, logout, deleteAccount
│   │   │   ├── google-oauth.ts        # expo-web-browser openAuthSessionAsync + Linking callback parsing
│   │   │   ├── api.ts                 # /api/v1/auth/* and /api/v1/users/me calls
│   │   │   └── types.ts
│   │   └── profile/
│   │       ├── api.ts                 # GET/PATCH /api/v1/profiles/me
│   │       ├── validation.ts          # Client validation matching backend ProfileUpdateRequest
│   │       └── types.ts
│   └── components/                    # Reusable accessible RN form fields, buttons, banners, DeleteAccountModal
└── tests/                             # Module-wise mobile test suites
    ├── setup.ts                       # Mocks for expo-secure-store, expo-web-browser, expo-router
    ├── lib/
    │   └── api-client.test.ts         # Single-flight 401 refresh lock, timeout, wipe on 401/403
    ├── features/auth/
    │   ├── login.test.tsx             # Login validation, 401/403/429 messages, Google OAuth flow
    │   ├── register.test.tsx          # Password rules, 409 conflict
    │   └── google-callback.test.tsx   # Single-use callback guard & error states
    └── features/profile/
        └── profile.test.tsx           # Profile GET/PATCH, bounds validation, no user_id sent, logout-all, delete
```

---

## 3. Minimal Backend Support for Mobile Google OAuth (Surgical Update)

Because Google Web OAuth clients redirect to `http://localhost` / `https://` rather than custom mobile schemes (`healthtrack://` or `exp://`):
1. Add `app_redirect_uri: Mapped[str | None]` on `OAuthState` (plus Alembic migration `0002_oauth_state_app_redirect.py`) and `ALLOWED_MOBILE_REDIRECT_PREFIXES` in `backend/app/core/config.py` (default `["healthtrack://", "exp://"]`; `production` rejects `exp://`).
2. `GET /api/v1/auth/google/login` accepts optional `app_redirect_uri` validated strictly against `ALLOWED_MOBILE_REDIRECT_PREFIXES` (400 if untrusted — prevents open redirect).
3. Add `GET /api/v1/auth/google/mobile-redirect` which looks up the unconsumed, unexpired `OAuthState` by `state` hash and issues a `302` redirect to `<app_redirect_uri>?code=...&state=...` (preserving single-use `OAuthState` consumption for `POST /api/v1/auth/google/callback`).
4. Add `backend/tests/auth/test_google_oauth.py` cases covering allowlisted mobile redirect, open-redirect rejection (`400`), and migration `0002` upgrade/downgrade.

---

## 4. Ordered Implementation Tasks (Step 4 — After Approval)

1. **Backend Mobile OAuth Bridge**: Update `config.py`, `OAuthState` + migration `0002`, `auth/service.py`, `auth/router.py`, and add backend unit/migration tests (`uv run pytest`).
2. **Expo Project Scaffold & Env**: Initialize Expo + TypeScript + Expo Router + `expo-secure-store` + `expo-web-browser` + Jest in `frontend/`, add `frontend/.env.example` and gitignored `frontend/.env`.
3. **Core Mobile Networking & Secure Storage (`src/lib/`)**: Implement `config.ts`, `auth-storage.ts`, and `api-client.ts` with single-flight refresh lock.
4. **Auth & Google SSO (`src/features/auth/`, `src/app/(auth)/`)**: Implement `AuthProvider`, `login.tsx`, `register.tsx`, `google-oauth.ts`, and deep-link `callback.tsx`.
5. **Protected Shell & Profile (`src/app/(protected)/`, `src/features/profile/`)**: Implement protected layout, `dashboard.tsx`, and `profile.tsx` (editable goals/units/activity/period opt-in, `Logout`, `Logout All`, `Delete Account` confirmation).
6. **Module-Wise Testing (Step 5)**: Write & run `npm test` (Jest module-wise suites), `npx tsc --noEmit`, and `npm run lint`; record results in `docs/handoffs/frontend-auth/TEST_REPORT.md` (and re-run `backend` Pytest).
7. **Review (Step 6) + Fixes (Step 7) + Docs (Step 8)**: Reviewer audits (`REVIEW.md`), resolve findings, update `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/FRONTEND_INTEGRATION.md`, and `docs/handoffs/frontend-auth/README.md`, then request Step 9 approval.

---

> **Approval Required (Step 3):** Confirm if you approve this **React Native + Expo mobile** plan (including the small backend mobile OAuth redirect bridge) so I can begin **Step 4 (Implementation)**.
