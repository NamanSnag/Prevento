# Health Track — Architecture

## Current Repository State

- `frontend/` — **initialized** mobile application (`React Native + Expo SDK 58 + TypeScript + Expo Router`)
- `backend/` — **initialized** modular monolith (`Python 3.12+`, `FastAPI`, `SQLAlchemy 2.x`, `Alembic`, `PostgreSQL`)
- `docker-compose.yml` — PostgreSQL 16 + FastAPI backend container orchestration
- `docs/` — product, architecture, roadmap, workflow, frontend integration, and handoff documentation
- `.agents/` — Antigravity custom agents and reusable skills

## Technology Stack

- **Mobile Frontend (`frontend/`)**: React Native (`0.88`), Expo (`~58.1`), Expo Router (`src/app/`), `expo-splash-screen`, TypeScript (`strict`), Zustand (`^5.1`), `@expo/vector-icons`, `expo-secure-store`, `expo-web-browser`, `expo-linking`, Jest (`jest-expo`) + `@testing-library/react-native`
- **Backend / API (`backend/`)**: Python 3.12+, FastAPI, Uvicorn, Pydantic v2 (`pydantic-settings`), `uv`
- **Database / Storage**: PostgreSQL 16 (`psycopg[binary]`), SQLAlchemy 2.x, Alembic
- **Authentication & Security**: `PyJWT` (short-lived access JWTs), `argon2-cffi` (Argon2id password hashing), `google-auth` + `httpx` (Google OAuth 2.0 PKCE + ID token verification), keyed HMAC-SHA256 refresh tokens, OAuth state tokens, and audit pseudonyms
- **AI Services**: *TBD (food recognition & health assistant providers/boundaries not yet implemented)*
- **Testing & Quality**: Pytest (`pytest`, `pytest-cov`), Ruff, Jest (`jest-expo`), ESLint (`eslint-config-expo`), `tsc --noEmit`

## Mobile Frontend Architecture (`frontend/src/`)

```text
frontend/src/
├── app/                         # Expo Router screens & layouts (scheme: healthtrack://)
│   ├── _layout.tsx              # Root SplashScreen handoff, Zustand auth bootstrap, Stack + AppLaunchOverlay
│   ├── index.tsx                # Auth status redirect
│   ├── (auth)/                  # Botanical "preva." Login, Register, Google deep-link callback
│   └── (protected)/             # Auth-guarded Tabs: Dashboard shell & Profile management
├── theme/
│   ├── tokens.ts                # Botanical palette (colors, spacing, radii, typography, shadows)
│   └── index.ts                 # Barrel exports
├── stores/
│   ├── auth-store.ts            # useAuthStore (generation-guarded bootstrap, sign-in/up, Google SSO, logout/delete)
│   └── profile-store.ts         # useProfileStore (generation-guarded profile fetch/update & post-signup syncWarning)
├── lib/
│   ├── config.ts                # EXPO_PUBLIC_API_URL (https:// enforced in non-dev builds)
│   ├── auth-storage.ts          # In-memory access_token + Expo SecureStore refresh_token
│   └── api-client.ts            # Fetch wrapper (15s timeout, single-flight 401 refresh lock)
├── features/
│   ├── auth/                    # Auth API, Google OAuth state/exchange, auth types & error formatting
│   └── profile/                 # Profile API & strict client validation (never sends user_id)
└── components/                  # AppLaunchOverlay, BotanicalBackdrop, BrandHeader, FormField, ErrorBanner, DeleteAccountModal
```

## Backend Modular Monolith (`backend/app/`)

```text
app/
├── main.py                  # FastAPI factory, TrustedHostMiddleware, CORS, safe 500 handler, /health
├── core/                    # Config/prod guardrails, DB engine/session, redacting JSON logs, crypto, rate limit
└── modules/
    ├── identity/            # User, UserIdentity, GET/DELETE /api/v1/users/me, soft-delete & retention purge
    ├── auth/                # Register, login, Google OAuth 2.0 + mobile deep-link trampoline, rotating RefreshSession
    ├── authz/               # get_current_user, get_current_active_user, ensure_owner
    ├── audit/               # Append-only AuditLog (HMAC actor_hash/ip_hash, fixed detail_code, zero PHI)
    └── profiles/            # UserProfile (GET/PATCH /api/v1/profiles/me) scoped by current_user.id
```

### Module Boundaries & Future Health Modules
Every future health tracking module (`meals`, `hydration`, `steps_activity`, `sleep`, `period`, `nutrition`, `weight`, `exercise`) must live under `backend/app/modules/<domain>/` (`models.py`, `schemas.py`, `service.py`, `router.py`) and depend only on:
- `app.core.database.Base` / `app.core.database.BaseModel` (`created_at`, `updated_at`, `deleted_at`, `is_deleted`) and `app.core.database.get_db`
- `app.modules.authz.dependencies.get_current_active_user`
- `app.modules.authz.ownership.ensure_owner`
- `app.modules.audit.service.record_audit_event`

Never trust client-supplied `user_id` values; derive ownership strictly from `current_user.id` and enforce `extra="forbid"` on write schemas.

## Security, Privacy & HIPAA Technical Safeguards

- **Backend production hashing**: Passwords hashed via Argon2id; refresh tokens hashed via keyed HMAC-SHA256 (`TOKEN_HASH_PEPPER`); OAuth state tokens hashed via keyed HMAC-SHA256 (`OAUTH_STATE_SECRET`); log and audit identifiers (`actor_hash`, `ip_hash`) pseudonymized via keyed HMAC-SHA256 (`AUDIT_HASH_KEY`).
- **Mobile token protection**: `access_token` is held strictly in memory; `refresh_token` is stored in hardware-backed `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), never `AsyncStorage`. Transient offline/timeout errors do not wipe valid SecureStore refresh tokens.
- **Log & error safety**: Backend `JsonLogFormatter` redacts sensitive keys, compound secret/email/token keys, Bearer tokens, DB URL credentials, and exception tracebacks.
- **Session & deletion safety**: Refresh tokens are single-use within a `family_id`; reuse revokes the entire family. Soft-deleted accounts (`is_active=False`, `deleted_at`, `purge_after`) immediately revoke all sessions and are blocked on every authenticated request via `get_current_active_user`.
- **Production fail-fast**: Backend `ENVIRONMENT=production` rejects `DEBUG=True`, weak/reused cryptographic keys, placeholder Google credentials, wildcard CORS/hosts, `exp://` redirects, non-HTTPS `GOOGLE_REDIRECT_URI`, and non-SSL PostgreSQL settings. Mobile non-dev builds require an `https://` `EXPO_PUBLIC_API_URL`.
- **HIPAA boundary**: Application controls implement technical safeguards (authentication, ownership isolation, session expiration/revocation, hashed audit trail, log redaction, encrypted mobile token storage). Production HIPAA compliance also requires encrypted PostgreSQL volumes, TLS termination, KMS secret management, and signed BAAs with infrastructure/AI providers.

## Architecture Change Log

| Date | Change | Approved Plan | Notes |
| :--- | :--- | :--- | :--- |
| Initial | Created baseline architecture doc (`TBD` stack) | Setup | `frontend/` and `backend/` empty |
| 2026-12-05 | Implemented backend modular monolith foundation & auth | [backend PLAN](handoffs/backend-foundation/PLAN.md) | Verified on SQLite + live Postgres 16 via Docker Compose |
| 2026-12-05 | Implemented React Native + Expo mobile auth/profile app & backend mobile OAuth bridge | [frontend PLAN](handoffs/frontend-auth/PLAN.md) | `17` Jest tests & `48` Pytest tests passing; Reviewer `Approved` |
| 2026-12-06 | Added `preva.` botanical auth UI, uniform `@/theme` tokens & Zustand global stores | [ui-theme-zustand PLAN](handoffs/ui-theme-zustand/PLAN.md) | `9` Jest suites (`25` tests), `tsc --noEmit`, `expo lint` passing; Reviewer `Approved` |
| 2026-12-06 | Added `preva.` app icon/splash PNGs, `expo-splash-screen`, `AppLaunchOverlay` & native prebuild | [icon-load-animation PLAN](handoffs/icon-load-animation/PLAN.md) | `10` Jest suites (`29` tests), `tsc --noEmit`, `expo lint`, `expo prebuild --clean` passing; Reviewer `Approved` |
| 2026-12-06 | Added optional `gender` (`UserProfile`, Alembic `0004`, Create Account & Profile UI, log redaction) | [profile-gender PLAN](handoffs/profile-gender/PLAN.md) | `51` Pytest tests, Ruff, `10` Jest suites (`29` tests), `tsc`, `expo lint` passing; Reviewer `Approved` |
