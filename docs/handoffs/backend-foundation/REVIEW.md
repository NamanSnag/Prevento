# Code, Security, Privacy & Architecture Review: Health Track Backend Foundation

- **Milestone:** `backend-foundation` (Step 6 — Code & Security Review, Step 7 Re-Verified)
- **Date:** 2026-12-05
- **Reviewer:** Reviewer Agent (read-only audit against `AGENTS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/handoffs/backend-foundation/PLAN.md`, and `docs/handoffs/backend-foundation/TEST_REPORT.md`)
- **Initial Verdict (Step 6):** `Changes Requested`
- **Re-Verification Verdict (Step 7):** **`Approved`** *(with PostgreSQL 16 / Docker live-environment caveat: tests verified against SQLite `PRAGMA foreign_keys=ON` because `docker` is not installed on this host)*

---

## Step 7 Re-Verification Summary

All **1 Critical**, **4 High**, **5 Medium**, and **4 Low** findings below were verified as resolved across the updated code, Alembic migration, `Dockerfile`, `alembic.ini`, and expanded 45-test suite (`93%` coverage, `ruff check` clean). Live PostgreSQL 16 execution (`with_for_update()` locking, `sslmode=require`, `alembic upgrade head`) remains to be run via `docker compose up` once Docker is available.

---

## Summary

The `backend-foundation` implementation establishes a clean modular-monolith layout (`core`, `identity`, `auth`, `authz`, `audit`, `profiles`) with Argon2id password hashing, keyed HMAC-SHA256 refresh tokens and audit pseudonyms, `extra="forbid"` request validation, soft-delete enforcement in `get_current_active_user`, and 37 passing unit/integration tests on SQLite (94% coverage).

However, **1 Critical**, **4 High**, **5 Medium**, and **4 Low** findings must be addressed before Step 8 documentation/closure—most notably an unverified-email pre-account-takeover path in Google OAuth account linking, PKCE `code_verifier` exposure + replayable OAuth `state`, a concurrent refresh-token rotation race condition, unredacted exception tracebacks in JSON logs, and a production PostgreSQL SSL guardrail bypass.

---

## Findings

### Critical

#### 1. Pre-Account Takeover via Automatic Google OAuth Linking to Unverified Password Accounts
- **Locations:**
  - `backend/app/modules/identity/models.py:12-35`
  - `backend/app/modules/auth/service.py:81-127`
  - `backend/app/modules/auth/service.py:242-274`
  - `backend/tests/auth/test_google_oauth.py:78-99`
- **Issue:** `register_with_password` creates an active `User` (`is_active=True`) without verifying ownership of the email address (`User` has no `email_verified` column). Subsequently, `authenticate_google_callback` falls back to `get_user_by_email(db, claims.email)` and unconditionally links a new Google `UserIdentity` to that existing `User` (lines 266–273) as long as the user is active and not soft-deleted.
- **Impact:** An attacker can pre-register `victim@example.com` with an attacker-chosen password before the victim ever uses Health Track. When the victim later signs in via Google OAuth, their Google identity is silently linked to the attacker's `User` record. The attacker retains full login access via `POST /api/v1/auth/login` to read and mutate all profile and future PHI records created by the victim.
- **Remediation:**
  1. Add `email_verified: Mapped[bool]` (default `False` for password registration, `True` when created via Google OAuth) on `User` and in `0001_initial_auth_identity_profiles.py`.
  2. In `authenticate_google_callback`, **never** auto-link a Google `UserIdentity` to an existing `User` where `user.email_verified is False` (reject with `409 Conflict`).
  3. Update `tests/auth/test_google_oauth.py` to verify that unverified password accounts are **not** silently linked via Google OAuth, while verified accounts can link safely.

---

### High

#### 2. PKCE `code_verifier` Exposed in Signed OAuth `state` JWT & OAuth `state` Replayable
- **Locations:**
  - `backend/app/core/security.py:104-136`
  - `backend/app/modules/auth/oauth_google.py:41-57`
  - `backend/app/modules/auth/service.py:203`
- **Issue:**
  1. `create_signed_oauth_state` embeds `code_verifier` directly in an unencrypted signed JWT placed in the front-channel authorization URL and JSON response, exposing `code_verifier` to URL observers.
  2. `nonce` is never persisted or invalidated on first use, allowing `state` replay for its full 10-minute TTL.
- **Remediation:** Persist short-lived single-use `oauth_states` rows (`state_hash`, `code_verifier`, `expires_at`, `consumed_at`), send only an opaque random `state` token in the URL, and atomically consume the record inside `authenticate_google_callback`.

#### 3. Concurrent Refresh Token Rotation Race Condition Bypasses Reuse Detection
- **Locations:** `backend/app/modules/auth/service.py:290-398`
- **Issue:** `rotate_refresh_token` reads `RefreshSession` via plain `SELECT` and updates `revoked_at` / `replaced_by_id` at commit time. Under `READ COMMITTED`, concurrent requests with the same `refresh_token` can mint two successor tokens without triggering reuse detection.
- **Remediation:** Lock with `.with_for_update()` and perform an atomic conditional `UPDATE ... WHERE id = :id AND revoked_at IS NULL AND replaced_by_id IS NULL`, rolling back and revoking the family on `rowcount != 1`.

#### 4. Unredacted Exception Tracebacks in `JsonLogFormatter` & Incomplete PHI/Secret Key Redaction
- **Locations:** `backend/app/core/logging.py:11-48, 64-65`
- **Issue:** `formatException` output is not passed through `sanitize_log_value`; `_SENSITIVE_KEYS` omits `oauth_state_secret`, `google_client_secret`, `client_secret`, `database_url`, `code`, `state`, and profile goal/activity fields, and only checks exact key names rather than compound keys or DB URL credentials.
- **Remediation:** Sanitize formatted tracebacks, redact DB credentials (`://user:pass@`), add missing keys, and match sensitive key substrings.

#### 5. Production PostgreSQL SSL Guardrail Bypass via `DATABASE_URL` & Unencrypted Alembic Connections
- **Locations:** `backend/app/core/config.py:90-94`, `backend/app/core/database.py:21-26`, `backend/alembic/env.py:44-52`
- **Issue:** `validate_production_guardrails` allows `?sslmode=disable` inside `DATABASE_URL` if `POSTGRES_SSL_MODE="require"`, and `alembic/env.py` ignores `POSTGRES_SSL_MODE`.
- **Remediation:** Explicitly reject `sslmode=disable|allow|prefer` in `DATABASE_URL` in production, and reuse `build_engine(get_settings())` in `alembic/env.py`.

---

### Medium

#### 6. In-Memory `SlidingWindowRateLimiter` Unbounded Memory Growth & Unthrottled Logout
- **Locations:** `backend/app/core/rate_limit.py:14-63`, `backend/app/modules/auth/router.py:150-179`
- **Remediation:** Periodically prune expired keys and cap/evict buckets in `SlidingWindowRateLimiter`, and rate-limit `/logout` and `/logout-all`.

#### 7. Check-Then-Insert Race Conditions Raise Unhandled `IntegrityError` (HTTP 500)
- **Locations:** `backend/app/modules/auth/service.py:91-126, 222-274`, `backend/app/modules/profiles/service.py:13-22`
- **Remediation:** Catch `IntegrityError` on insert/flush and return `409 Conflict` (registration) or cleanly re-fetch (profile / Google callback).

#### 8. HIPAA Audit Log Coverage Gaps (`account.purge`, `authz` 403 Denials, Unknown Logout Token)
- **Locations:** `backend/app/modules/identity/service.py:62-68`, `backend/app/modules/authz/dependencies.py:53-62`, `backend/app/modules/authz/ownership.py:8-14`, `backend/app/modules/auth/service.py:411-412`
- **Remediation:** Record `account.purge` events in `purge_expired_deleted_users`, record `authz` `403` denials, and record `auth.logout` outcomes consistently.

#### 9. Missing Database Constraints & Retention/Cleanup Indexes
- **Locations:** `users.purge_after`, `refresh_sessions.expires_at`, `user_profiles` numeric `CheckConstraint`s, `audit_logs.outcome` `CheckConstraint`.
- **Remediation:** Add the indexes and `CheckConstraint`s to models and `0001_initial_auth_identity_profiles.py`.

#### 10. Automated Test Coverage Gaps
- **Remediation:** Add `httpx.MockTransport` tests for `GoogleOAuthClient`, OAuth state replay tests, atomic rotation/conflict tests, traceback & DB-URL redaction tests, 500 handler test, whitespace `display_name` test, and unknown-token logout test. (PostgreSQL 16 live execution remains pending Docker availability.)

---

### Low

11. **`GoogleOAuthClient` non-JSON handling & `access_type="offline"`** (`oauth_google.py:53, 83`).
12. **`ProfileUpdateRequest.display_name` whitespace-only input & `PUT /me` semantics** (`profiles/schemas.py:19`, `profiles/router.py:43-44`).
13. **Production config placeholder `GOOGLE_CLIENT_SECRET` & reused cryptographic keys** (`core/config.py:48-49, 73-82`).
14. **Minor cleanups**: extract `_deny_inactive_account` helper in `auth/service.py`, remove redundant `ensure_owner` in `profiles/service.py`, enforce `--frozen` in `Dockerfile` (with `uv.lock`), and add `path_separator = os` in `alembic.ini`.
