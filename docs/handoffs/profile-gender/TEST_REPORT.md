# Test Report: Optional `gender` Field in Create Account & User Profile (`profile-gender`)

- **Milestone:** `profile-gender` (Step 5 & Step 7 Fix Verification)
- **Date:** 2026-12-06

---

## 1. Execution Summary (Post-Fix Verification)

| Command | Scope | Result |
| :--- | :--- | :--- |
| `cd backend && uv run pytest` | Backend auth, identity, profiles, audit, core, migrations (`SQLite` temp DB) | **51 passed** (`2.24s`) |
| `cd backend && uv run ruff check .` | Backend Ruff lint & formatting rules | **All checks passed** |
| `cd frontend && npm test -- --verbose` | All 10 module-wise Jest suites (`jest-expo`, mocked `fetch`/Expo modules) | **10 suites, 29 tests passed** (`1.717s`) |
| `cd frontend && npx tsc --noEmit` | Strict TypeScript typecheck | **0 errors** |
| `cd frontend && npx expo lint` | ESLint (`eslint-config-expo`) | **0 errors, 0 warnings** |

> **Environment Scope Note:** Backend migration and API tests ran against SQLite via FastAPI `TestClient` and Alembic `upgrade("head")` / `downgrade("-1")` / `downgrade("base")`; live PostgreSQL `alembic upgrade head` in Docker was not re-run in this session. Frontend tests ran with mocked Expo/network modules in `jest-expo`.

---

## 2. Coverage Highlights

- **Log Redaction (`backend/tests/core/test_config_security.py`):** Verified `sanitize_log_value("gender", "non_binary") == "[REDACTED]"` and `"gender"` masking inside structured log dicts.
- **Backend Profiles (`backend/tests/profiles/test_profiles.py`):** Verified `GET /api/v1/profiles/me` defaults `"gender": null`, `PATCH /api/v1/profiles/me` persists `"non_binary"`, clears back to `None`, and rejects invalid `"gender"` with `422`.
- **Backend Migrations (`backend/tests/migrations/test_migrations.py`):** Verified `0004_profile_gender` adds `gender` and `ck_profile_gender` on `upgrade("head")`, drops both cleanly on `downgrade("-1")`, restores cleanly on `upgrade("head")`, and drops cleanly on `downgrade("base")`.
- **Frontend Auth Store & UI (`register.test.tsx`, `auth-store.test.ts`, `profile.test.tsx`):** Verified optional toggle-to-select/deselect pills (`Female`, `Male`, `Non-binary`, `Prefer not to say`), `accessibilityState.selected`, `null` submission when cleared on both `RegisterScreen` and `ProfileScreen`, and `useAuthStore.signUpWithPassword` profile payload sync.
