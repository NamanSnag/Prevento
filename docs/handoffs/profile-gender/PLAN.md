# Implementation Plan: Optional `gender` Field in Create Account & User Profile (`profile-gender`)

- **Milestone:** `profile-gender` (Phase 1E — Demographic Wellness Profile Extension)
- **Stage:** Step 2 — Planning (**Awaiting Step 3 Human Approval**)
- **Date:** 2026-12-06

---

## 1. Goal & Confirmed Decisions

Add an inclusive, optional **Gender** selection to the **`preva.` Create Account** flow and persist it cleanly in the backend health profile and **Profile** editor:

1. **Options & Requirement Rule (Confirmed):**
   - Values: `"female" | "male" | "non_binary" | "prefer_not_to_say"`
   - UI Labels: **`Female`**, **`Male`**, **`Non-binary`**, **`Prefer not to say`**
   - Requirement: **Optional** (`null` by default; tapping an active pill deselects it back to `null`).
2. **Persistence & Exposure Scope (Confirmed — Full Stack):**
   - Persist `gender` on `UserProfile` (`user_profiles.gender`) via Alembic migration `0004_profile_gender`, Pydantic `ProfileUpdateRequest` / `ProfileResponse`, and mobile `ProfileScreen` as well as `RegisterScreen`.

---

## 2. Health-Tech Privacy, Security & Safety Boundaries

- **Sensitive Demographic / Health Data:** Treat `gender` with the same confidentiality as `birth_year` and `period_tracking_enabled`. Never log `gender` values in application logs or audit events (`AuditLog` continues recording only hashed actor/IP + `detail_code`).
- **Strict Ownership & Validation:**
  - Never send `user_id` from the client; backend `PATCH /api/v1/profiles/me` continues deriving ownership strictly from `current_user.id`.
  - Enforce allowed values at all three layers: DB `CheckConstraint` (`ck_profile_gender`), backend Pydantic `Literal` + `extra="forbid"`, and frontend `GenderOption` type/selector.
- **No Unintended Side Effects:** Leaving `gender` unselected on registration keeps it `null`; `period_tracking_enabled` remains an explicit independent opt-in rather than assuming gender.

---

## 3. Ordered Implementation Tasks

### Task 1: Backend Model, Schemas & Migration (`backend/`)
1. **`backend/app/modules/profiles/models.py`**
   - Add `gender: Mapped[str | None] = mapped_column(String(32), nullable=True)` on `UserProfile`.
   - Add `CheckConstraint("gender IS NULL OR gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say')", name="ck_profile_gender")` to `__table_args__`.
2. **`backend/app/modules/profiles/schemas.py`**
   - Define `GenderOption = Literal["female", "male", "non_binary", "prefer_not_to_say"]`.
   - Add `gender: GenderOption | None = None` to `ProfileUpdateRequest` and `gender: GenderOption | None` to `ProfileResponse`.
3. **`backend/alembic/versions/0004_profile_gender.py`**
   - Add Alembic revision `0004_profile_gender` (revises `0003_base_model_soft_delete`) using `op.batch_alter_table("user_profiles")` so both SQLite and PostgreSQL cleanly add nullable `gender` (`String(32)`) and `ck_profile_gender` (and drop both cleanly on `downgrade`).

### Task 2: Mobile Types, Validation & Store (`frontend/`)
1. **`frontend/src/features/profile/types.ts`**
   - Export `GenderOption = "female" | "male" | "non_binary" | "prefer_not_to_say"` and shared `GENDER_OPTIONS` label/value list (`{ value, label }[]`).
   - Add `gender: GenderOption | null` to `ProfileResponse` and `gender?: GenderOption | null` to `ProfileUpdatePayload`.
2. **`frontend/src/features/profile/validation.ts`**
   - Add `gender: GenderOption | null` to `ProfileFormValues` and pass `gender: form.gender` in `validateAndBuildProfilePayload`.
3. **`frontend/src/stores/auth-store.ts`**
   - Add `gender?: GenderOption | null` to `SignUpInput`.
   - Update `buildInitialProfilePayload()` to include `payload.gender = input.gender` when `input.gender != null`.

### Task 3: Mobile Create Account & Profile UI (`frontend/`)
1. **`frontend/src/app/(auth)/register.tsx`**
   - Add `gender` state (`useState<GenderOption | null>(null)`), passing it to `signUpWithPassword(...)`.
   - Render a clean optional **`Gender (Optional)`** selector card right below `Birth Year` matching the botanical `@/theme` card & pill styling of `Preferred Units`, with 4 selectable pills (`Female`, `Male`, `Non-binary`, `Prefer not to say`), toggle-to-unselect behavior, and `accessibilityRole="button"` + `accessibilityState={{ selected: gender === option.value }}`.
2. **`frontend/src/app/(protected)/profile.tsx`**
   - Include `gender: null` in `INITIAL_FORM` and hydrate `profile.gender` in `profileToForm`.
   - Render a matching `Gender` chip row below `Birth Year` reusing `GENDER_OPTIONS`, supporting tap-to-toggle (`null` to clear) and `accessibilityState={{ selected: form.gender === option.value }}`.

### Task 4: Automated Tests & Verification
1. **Backend tests (`backend/tests/`):**
   - Update profile API/model/migration tests (`backend/tests/profiles/` & `backend/tests/migrations/`):
     - Default `GET /api/v1/profiles/me` returns `"gender": null`.
     - Valid `PATCH /api/v1/profiles/me` accepts each `GenderOption` and `null`.
     - Invalid `"gender"` returns `422`.
     - Alembic `upgrade head` -> `downgrade -1` -> `upgrade head` verifies `0004_profile_gender`.
   - Run `cd backend && uv run pytest && uv run ruff check .`.
2. **Frontend tests (`frontend/tests/`):**
   - Update `tests/stores/auth-store.test.ts` (passes `gender` when provided, omits when unset).
   - Update `tests/features/auth/register.test.tsx` (selecting & deselecting Gender pills, submitting `gender` with registration).
   - Update `tests/features/profile/profile.test.tsx` (rendering saved `gender`, updating/clearing `gender`, and validating `ProfileResponse` mocks across `tests/`).
   - Run `cd frontend && npm test -- --verbose && npx tsc --noEmit && npx expo lint`.

---

## 4. Files Expected to Be Created or Modified

- **Created:**
  - `backend/alembic/versions/0004_profile_gender.py`
  - `docs/handoffs/profile-gender/` artifacts
- **Modified (Backend):**
  - `backend/app/modules/profiles/models.py`
  - `backend/app/modules/profiles/schemas.py`
  - `backend/tests/profiles/` and/or `backend/tests/migrations/` test files
- **Modified (Frontend):**
  - `frontend/src/features/profile/types.ts`
  - `frontend/src/features/profile/validation.ts`
  - `frontend/src/stores/auth-store.ts`
  - `frontend/src/app/(auth)/register.tsx`
  - `frontend/src/app/(protected)/profile.tsx`
  - `frontend/tests/stores/auth-store.test.ts`, `frontend/tests/stores/profile-store.test.ts`, `frontend/tests/features/auth/register.test.tsx`, `frontend/tests/features/profile/profile.test.tsx`, `frontend/tests/features/profile/dashboard.test.tsx` (fixture type parity)
- **Out of Scope:**
  - Changing `POST /api/v1/auth/register` body shape (initial profile fields continue syncing atomically via post-signup `PATCH /api/v1/profiles/me` with existing `syncWarning` fallback).
  - Pre-enabling `period_tracking_enabled` automatically based on `gender`.

---

## 5. Acceptance Criteria

1. Create Account (`RegisterScreen`) displays the optional 4-option `Gender (Optional)` selector in uniform `preva.` botanical style (`Female`, `Male`, `Non-binary`, `Prefer not to say`) with accessible selected states and toggle-to-clear behavior.
2. Submitting Create Account with a selected gender persists it to `user_profiles.gender` cleanly; leaving it unselected sends no forced default (`null`).
3. `ProfileScreen` loads the persisted `gender` and allows updating or clearing it via `PATCH /api/v1/profiles/me`.
4. Invalid `gender` values fail validation with `422` (`ProfileUpdateRequest`) and DB `ck_profile_gender`.
5. Backend (`uv run pytest`, `uv run ruff check .`) and Frontend (`npm test -- --verbose`, `npx tsc --noEmit`, `npx expo lint`) suites pass cleanly with zero regressions.
