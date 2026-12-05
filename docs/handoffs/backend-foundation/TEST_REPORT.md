# Test Report: Health Track Backend Foundation & Authentication

- **Milestone:** `backend-foundation` (Step 5 & Step 7 Re-Verification)
- **Date:** 2026-12-05
- **Python Environment:** CPython 3.12.15 via `uv` (`backend/.venv`)

---

## 1. Execution Summary

| Command | Scope | Result |
| :--- | :--- | :--- |
| `cd backend && uv run pytest -v --cov=app --cov-report=term-missing` | All 11 module-wise test files | **45 passed** in `2.51s`, **93% total coverage** (`900` stmts, `64` missed) |
| `cd backend && uv run ruff check app alembic tests` | Lint & import checks | **All checks passed** |

> **Environment Scope Note:** `docker` / PostgreSQL is not installed in PATH on this machine, so the automated suite ran against isolated per-test SQLite databases with `PRAGMA foreign_keys=ON`. PostgreSQL-specific runtime behaviors (`with_for_update()` row locking under concurrency, `sslmode=require`, and `alembic upgrade head` against PostgreSQL 16) must still be verified via `docker compose up` in an environment with Docker running.

---

## 2. Module-Wise Test Breakdown

| Module Suite | Tests | Coverage Focus |
| :--- | :---: | :--- |
| `tests/core/test_health.py` | 3 | `/health` `200 ok`; DB outage returns `503`; unhandled exception handler returns safe `500` without leaking credentials |
| `tests/core/test_config_security.py` | 15 | `ENVIRONMENT=production` fail-fast (weak/placeholder/reused crypto keys, placeholder Google secret, `DEBUG=True`, `*` CORS/hosts, `POSTGRES_SSL_MODE=disable`, `?sslmode=disable` in URL); Argon2id verify; keyed HMAC-SHA256 token & pseudonym hashing; JWT tampering; log redaction of tokens/emails/DB credentials/PHI/tracebacks |
| `tests/core/test_rate_limit.py` | 2 | Sliding-window rate limit (`429` + `Retry-After`) on login & logout; stale bucket pruning and `max_buckets` cap |
| `tests/identity/test_identity_deletion.py` | 2 | `GET/DELETE /api/v1/users/me`, soft-delete sets `deleted_at`/`purge_after`/`is_active=False` and revokes sessions immediately, unexpired JWT denied (`403`), `purge_expired_deleted_users` deletes only expired accounts & records `account.purge` audit logs |
| `tests/auth/test_password_auth.py` | 4 | Register (`201`), duplicate email (`409`), login (`200`), wrong/unknown credentials (`401`), soft-deleted login block (`403`) |
| `tests/auth/test_google_oauth.py` | 8 | Opaque single-use `OAuthState` + server-side PKCE `code_verifier`, `503` when unconfigured, callback creates verified user & blocks state replay (`401`), blocks linking unverified password account (`409`), links verified user, rejects invalid state (`401`) & deleted user (`403`), `verify_id_token` rejects unverified email/untrusted issuer, `httpx.MockTransport` HTTP token exchange error/malformed-JSON/success paths |
| `tests/auth/test_token_rotation_revocation.py` | 3 | Refresh rotation + reuse-family revocation; expired refresh (`401`); `/logout` (including unknown-token audit) & `/logout-all` |
| `tests/authz/test_authz_isolation.py` | 4 | Missing/tampered/expired Bearer JWT (`401`), `ensure_owner` (`403`), cross-user profile isolation |
| `tests/audit/test_audit_log.py` | 1 | Append-only `audit_logs` recorded across register/profile/login-failure/soft-delete with 64-char HMAC `actor_hash`/`ip_hash` and zero raw PII/PHI |
| `tests/profiles/test_profiles.py` | 2 | `GET`/`PATCH /api/v1/profiles/me`, `extra="forbid"` rejects client-supplied `user_id` (`422`), whitespace-only `display_name` rejected (`422`), bounds checks on `birth_year`/`height_cm`/units |
| `tests/migrations/test_migrations.py` | 1 | `alembic upgrade head` creates all 6 tables (`users`, `user_identities`, `refresh_sessions`, `oauth_states`, `audit_logs`, `user_profiles`); `alembic downgrade base` drops them cleanly (no Alembic deprecation warning) |
