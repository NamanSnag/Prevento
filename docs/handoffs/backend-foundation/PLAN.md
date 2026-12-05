# Implementation Plan: Health Track Backend Foundation & Authentication

- **Feature / Milestone:** `backend-foundation`
- **Status:** `Awaiting Approval` (Step 3 Gate)
- **Owner:** Planner Agent -> Developer -> Tester -> Reviewer -> Documenter

---

## 1. Goal & Scope

Establish a production-ready **modular monolith** backend foundation for **Health Track** inside `backend/` (with root `docker-compose.yml`) using **Python 3.12+**, **FastAPI**, **PostgreSQL**, **SQLAlchemy 2.x**, **Alembic**, **Pydantic v2**, **JWT + Refresh Token Rotation**, **Google OAuth 2.0**, and **Pytest**.

### Confirmed Decisions (Clarified with Developer)
1. **Workspace layout**: Implement inside existing `backend/` and root `docker-compose.yml` (do not create a separate sibling directory; initialize Git only if/when explicitly requested).
2. **Authentication modes**: Support **both** email/password registration/login and **Google OAuth 2.0** SSO backed by a unified `User` identity and refresh-token session management.
3. **Account deletion & privacy**: **Soft delete with retention window** (`deleted_at`, `purge_after`, `is_active=False`), immediate revocation of all active sessions/tokens, immediate rejection of subsequent API calls, and a clean purge operation for expired records after the configured retention period.
4. **HIPAA technical safeguards & production hashing**:
   - **Hashed at rest / in logs**: Passwords (Argon2id), refresh tokens (keyed HMAC-SHA256 in production), and log/audit identifiers (`actor_hash`, `ip_hash` via keyed HMAC-SHA256) are always one-way hashed—never stored or logged in plaintext.
   - **Readable profile/health fields**: Stored in PostgreSQL relying on encrypted database storage at rest + TLS in transit in production; never emitted to logs or error responses.
   - **Scope note**: Software controls satisfy technical safeguards (auth, ownership isolation, session expiry/revocation, audit trail, secret/PHI log redaction); full HIPAA compliance in production also requires infrastructure/organizational controls (encrypted PostgreSQL volumes, TLS termination, KMS secret management, and signed BAAs with infrastructure/AI providers).
5. **Local toolchain**: Manage Python 3.12+ dependencies via `uv` (`pyproject.toml` + `uv.lock`) and PostgreSQL via root `docker-compose.yml`.

### Out of Scope (Explicitly Excluded)
- Implementing any future health tracking modules (meal tracking, hydration, steps/activity, sleep, period tracking, calories/nutrition, weight, exercise).
- Frontend application code (`frontend/` remains untouched).
- Autonomous `git init`/`git commit`/`git push` or cloud deployment.

---

## 2. Target Architecture & Directory Structure

### Repository Layout
```text
trackers/
├── .gitignore                         # Ignores .env, .venv/, __pycache__/, .pytest_cache/ (tracks .env.example)
├── docker-compose.yml                 # PostgreSQL 16 + FastAPI backend service
├── backend/
│   ├── pyproject.toml                 # Python >=3.12, pinned compatible deps & pytest config
│   ├── .env.example                   # Complete env template with safe local dev config & prod warnings
│   ├── .env                           # Gitignored local config copied from .env.example for local runs
│   ├── Dockerfile                     # Multi-stage Python 3.12 + uv production/dev image
│   ├── alembic.ini                    # Alembic config reading DB URL from core settings
│   ├── alembic/
│   │   ├── env.py                     # Imports SQLAlchemy Base & all module models
│   │   └── versions/
│   │       └── 0001_initial_auth_identity_profiles.py
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                    # FastAPI app factory, CORS, exception handlers, /health
│   │   ├── core/
│   │   │   ├── config.py              # Pydantic v2 BaseSettings (secrets, CORS, JWT, OAuth, retention)
│   │   │   ├── database.py            # SQLAlchemy 2.x Engine/SessionLocal, DeclarativeBase, get_db
│   │   │   ├── logging.py             # Structured logging with secret/PII redaction filter
│   │   │   ├── security.py            # Argon2id password hashing, JWT access tokens, opaque token hashing
│   │   │   └── rate_limit.py          # Sliding-window rate limiter dependency for auth routes
│   │   └── modules/
│   │       ├── identity/              # User & UserIdentity models, identity lookup, soft-delete/purge
│   │       │   ├── models.py
│   │       │   ├── schemas.py
│   │       │   └── service.py
│   │       ├── auth/                  # Register, login, Google OAuth 2.0, refresh rotation, logout/revoke
│   │       │   ├── models.py          # RefreshSession (family_id, token_hash, revoked_at, replaced_by_id)
│   │       │   ├── schemas.py
│   │       │   ├── oauth_google.py    # Google auth URL + code exchange + strict ID token verification
│   │       │   ├── service.py
│   │       │   └── router.py
│   │       ├── authz/                 # Reusable dependencies for all future health modules
│   │       │   ├── dependencies.py    # get_current_user, get_current_active_user
│   │       │   └── ownership.py       # ensure_owner(resource_user_id, current_user_id)
│   │       ├── audit/                 # Append-only HIPAA-aligned security/access audit log
│   │       │   ├── models.py          # AuditLog (occurred_at, event_type, actor_hash, ip_hash, outcome, detail_code)
│   │       │   └── service.py         # record_audit_event(...) with non-PHI fixed codes & HMAC hashes
│   │       └── profiles/              # User health profile (strictly scoped to authenticated user)
│   │           ├── models.py
│   │           ├── schemas.py
│   │           ├── service.py
│   │           └── router.py
│   └── tests/                         # Module-wise test suites mirroring app structure
│       ├── conftest.py                # Shared isolated DB fixture, test client, auth helpers
│       ├── core/
│       │   ├── test_health.py         # /health liveness + DB check
│       │   ├── test_config_security.py # Prod secret/CORS fail-fast, Argon2id, HMAC hashing, log redaction
│       │   └── test_rate_limit.py     # Auth sliding-window rate limiter
│       ├── identity/
│       │   └── test_identity_deletion.py # User/UserIdentity lookup, soft-delete, purge_expired_deleted_users
│       ├── auth/
│       │   ├── test_password_auth.py  # Register, login, invalid credentials, deleted-account block
│       │   ├── test_google_oauth.py   # Google OAuth URL/state/PKCE, ID token verification, unverified rejection
│       │   └── test_token_rotation_revocation.py # Refresh rotation, reuse family revocation, logout/logout-all
│       ├── authz/
│       │   └── test_authz_isolation.py # JWT validation, active-user check, ensure_owner, cross-user isolation
│       ├── audit/
│       │   └── test_audit_log.py      # Append-only audit events, HMAC actor_hash/ip_hash, zero PII/PHI
│       ├── profiles/
│       │   └── test_profiles.py       # GET/PATCH /profiles/me, extra="forbid", unit/range validation, isolation
│       └── migrations/
│           └── test_migrations.py     # Alembic upgrade head / downgrade base verification
└── docs/
    ├── ARCHITECTURE.md                # Updated at Step 8
    ├── ROADMAP.md                     # Updated at Step 8
    ├── FRONTEND_INTEGRATION.md        # Created/updated at Step 8 (API & auth contract)
    └── handoffs/backend-foundation/
        ├── PLAN.md                    # This document
        ├── TEST_REPORT.md             # Step 5 output (Tester)
        ├── REVIEW.md                  # Step 6 output (Reviewer)
        └── README.md                  # Step 8 handoff summary (Documenter)
```

### Dependency Selection (Minimal & Compatible)
- **Web / Validation**: `fastapi`, `uvicorn[standard]`, `pydantic>=2`, `pydantic-settings`
- **Database / Migrations**: `sqlalchemy>=2.0`, `psycopg[binary]>=3.2`, `alembic` (single psycopg v3 driver for both app and Alembic)
- **Security / OAuth**: `PyJWT[crypto]`, `argon2-cffi`, `httpx`, `google-auth` (for strict Google ID token signature/issuer/audience verification)
- **Testing / Dev**: `pytest`, `pytest-cov`, `httpx`, `ruff` (optional lint)

---

## 3. Data Model & Boundary Design

### `identity` Module
- **`users`**:
  - `id`: `UUID` PK (server-generated `uuid4`)
  - `email`: `String(320)` unique, indexed, normalized lowercase
  - `password_hash`: `String`, nullable (NULL for Google-only accounts)
  - `is_active`: `Boolean` default `True`
  - `deleted_at`: `DateTime(timezone=True)`, nullable
  - `purge_after`: `DateTime(timezone=True)`, nullable
  - `created_at`, `updated_at`: `DateTime(timezone=True)`
- **`user_identities`**:
  - `id`: `UUID` PK
  - `user_id`: `UUID` FK -> `users.id` (`ON DELETE CASCADE`)
  - `provider`: `String(32)` (e.g., `"google"`)
  - `provider_subject`: `String(255)` (Google `sub`, never email)
  - `email_at_link`: `String(320)`
  - `created_at`: `DateTime(timezone=True)`
  - Unique constraint on `(provider, provider_subject)`

### `auth` Module
- **`refresh_sessions`**:
  - `id`: `UUID` PK
  - `user_id`: `UUID` FK -> `users.id` (`ON DELETE CASCADE`), indexed
  - `family_id`: `UUID`, indexed (groups rotated tokens in one login chain)
  - `token_hash`: `String(64)` unique, indexed (keyed HMAC-SHA256 hex of opaque refresh token; raw token never stored)
  - `replaced_by_id`: `UUID`, nullable (points to successor session on rotation)
  - `revoked_at`: `DateTime(timezone=True)`, nullable
  - `expires_at`: `DateTime(timezone=True)`
  - `user_agent`: `String(255)`, nullable (truncated metadata, no sensitive headers)
  - `created_at`: `DateTime(timezone=True)`

### `audit` Module (HIPAA-Aligned Access & Auth Trail)
- **`audit_logs`** *(append-only; no update/delete API endpoints)*:
  - `id`: `UUID` PK
  - `occurred_at`: `DateTime(timezone=True)`, indexed
  - `event_type`: `String(64)`, indexed (e.g., `auth.register`, `auth.login`, `auth.google`, `auth.refresh`, `auth.refresh.reuse_detected`, `auth.logout`, `auth.logout_all`, `profile.read`, `profile.update`, `account.soft_delete`, `account.purge`)
  - `actor_hash`: `String(64)`, nullable, indexed (keyed HMAC-SHA256 of `user_id` or submitted identifier; never raw email/PII)
  - `ip_hash`: `String(64)`, nullable (keyed HMAC-SHA256 of client IP; never raw IP)
  - `outcome`: `String(16)` (`"success"` | `"failure"` | `"denied"`)
  - `resource_type`: `String(32)`, nullable (e.g., `"user"`, `"session"`, `"profile"`)
  - `detail_code`: `String(64)`, nullable (fixed non-PHI reason code such as `"invalid_credentials"`, `"account_deleted"`, `"token_reused"`)

### `profiles` Module
- **`user_profiles`**:
  - `id`: `UUID` PK
  - `user_id`: `UUID` FK -> `users.id` (`ON DELETE CASCADE`), unique
  - `display_name`: `String(100)`, nullable
  - `birth_year`: `Integer`, nullable (validated reasonable range; avoids storing unnecessary exact DOB unless needed)
  - `height_cm`: `Float`, nullable (validated `> 0` and reasonable bounds)
  - `preferred_weight_unit`: `Enum("kg", "lb")` default `"kg"`
  - `preferred_hydration_unit`: `Enum("ml", "oz")` default `"ml"`
  - `activity_level`: `Enum("sedentary", "light", "moderate", "active", "very_active")`, nullable
  - `daily_water_goal_ml`: `Integer`, nullable (`> 0`)
  - `daily_step_goal`: `Integer`, nullable (`> 0`)
  - `daily_calorie_goal`: `Integer`, nullable (`> 0`)
  - `period_tracking_enabled`: `Boolean` default `False`
  - `created_at`, `updated_at`: `DateTime(timezone=True)`

---

## 4. API Surface (v1)

- `GET /health` — Basic liveness + DB connectivity check (`{"status": "ok"}`, no secrets/stack traces).
- `POST /api/v1/auth/register` — Email + password registration -> returns access + refresh tokens (`201`). Rate-limited.
- `POST /api/v1/auth/login` — Email + password login -> returns access + refresh tokens (`200`). Rate-limited.
- `GET /api/v1/auth/google/login` — Generates signed short-lived OAuth `state` + PKCE `code_verifier` challenge and returns/redirects Google authorization URL. Rate-limited.
- `POST /api/v1/auth/google/callback` (and `GET` alias or `POST` token/code exchange) — Validates `state`, exchanges code with Google (or verifies Google ID token), checks `email_verified=True`, `aud`, `iss`, `exp`, links/creates identity, issues JWT + refresh token. Rate-limited.
- `POST /api/v1/auth/refresh` — Rotates refresh token; detects reuse of revoked/replaced tokens and revokes the entire `family_id`. Rate-limited.
- `POST /api/v1/auth/logout` — Revokes the submitted refresh session.
- `POST /api/v1/auth/logout-all` — Authenticated; revokes all active refresh sessions for `current_user.id`.
- `GET /api/v1/users/me` — Returns authenticated user identity summary (never `password_hash`).
- `DELETE /api/v1/users/me` — Soft-deletes account (`deleted_at`, `purge_after`, `is_active=False`), revokes all refresh sessions immediately, and returns deletion confirmation with scheduled purge timestamp.
- `GET /api/v1/profiles/me` — Returns `current_user`'s profile (auto-creates or returns 404 consistently—plan: auto-create empty profile on registration/first fetch or `PUT` upsert; `GET` returns 404 if unset or initializes cleanly—let's keep `PUT /profiles/me` upsert + `GET /profiles/me` returning current profile created on user registration for predictable frontend UX).
- `PATCH /api/v1/profiles/me` — Partial validated update of `current_user`'s profile (`user_id` always ignored if sent in client body via `extra="forbid"`).

---

## 5. Security, Privacy & Future-Module Guardrails

1. **No client-supplied `user_id` trust**: Every `/users/me`, `/profiles/me`, and future module route resolves `current_user` from `Depends(get_current_active_user)` and scopes DB queries by `current_user.id`. Request schemas use `ConfigDict(extra="forbid")` where appropriate so unknown fields like `user_id` or `is_active` cannot slip through.
2. **Soft-delete enforcement**:
   - Access tokens carry short TTL (e.g., 15 min) + `get_current_active_user` checks `user.is_active and user.deleted_at is None` on every authenticated request, ensuring deleted accounts cannot access resources even with an unexpired JWT.
   - Login, refresh, and Google OAuth reject soft-deleted accounts (`403` / `401` without leaking account existence details).
   - Provide `identity.service.purge_expired_deleted_users(db, now)` for scheduled/CLI cleanup after `purge_after`.
3. **Secrets, Production Hashing & HIPAA Transport/CORS**:
   - All secrets (`JWT_SECRET_KEY`, `OAUTH_STATE_SECRET`, `TOKEN_HASH_PEPPER`, `AUDIT_HASH_KEY`, `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) loaded via `pydantic-settings`.
   - **Fail-fast in production (`ENVIRONMENT=production`)**: startup rejects missing/weak/default keys (`< 32` chars for HMAC/JWT secrets), wildcard CORS, or insecure DB/transport configuration (`POSTGRES_SSL_MODE` / `TRUSTED_HOSTS` explicitly configured).
   - **Production hashing**: Passwords hashed via Argon2id; refresh tokens hashed via keyed HMAC-SHA256 (`TOKEN_HASH_PEPPER`); log and audit identifiers (`actor_hash`, `ip_hash`) hashed via keyed HMAC-SHA256 (`AUDIT_HASH_KEY`).
   - Explicit `CORS_ALLOWED_ORIGINS` and `TRUSTED_HOSTS` from config; never `*` with credentials.
   - Logging filter redacts `authorization`, `cookie`, `password`, `token`, `secret`, `email`, and profile/health fields.
4. **Future Health Modules Readiness**:
   - Future domains (`meals`, `hydration`, `steps_activity`, `sleep`, `period`, `nutrition`, `weight`, `exercise`) will live under `backend/app/modules/<domain>/` with `models.py`, `schemas.py`, `service.py`, `router.py`, importing only:
     - `app.core.database.Base`, `app.core.database.get_db`
     - `app.modules.authz.dependencies.get_current_active_user`
     - `app.modules.authz.ownership.ensure_owner`
     - `app.modules.audit.service.record_audit_event` (for HIPAA-aligned PHI access/mutation logging without raw PHI)

---

## 6. Ordered Implementation Tasks (Step 4 — After Approval)

1. **Docker, Env & Project Scaffold**:
   - Create root `.gitignore`, populate root `docker-compose.yml` (`postgres` + `backend` services with healthcheck), and create `backend/pyproject.toml`, `backend/.env.example` (full template with local config defaults + clear production secret warnings), gitignored local `backend/.env` copied from `.env.example`, and `backend/Dockerfile`.
   - Verify `uv` creates a Python 3.12 environment and resolves dependencies cleanly.
2. **Core Infrastructure (`app/core/`)**:
   - Implement `config.py`, `logging.py`, `database.py`, `security.py` (Argon2id + JWT + SHA-256 token hashing), `rate_limit.py`, and `main.py` app factory (`/health`, CORS, exception handlers).
3. **Identity, Auth & Authz Modules**:
   - Implement `modules/identity/` (`User`, `UserIdentity`, soft-delete & purge service).
   - Implement `modules/auth/` (`RefreshSession`, register/login, Google OAuth 2.0 `state` + ID token verification, token rotation + reuse detection, logout/logout-all, rate limiting).
   - Implement `modules/authz/` (`get_current_active_user`, `ensure_owner`).
   - Implement `modules/audit/` (`AuditLog` model, `record_audit_event` with HMAC-SHA256 `actor_hash`/`ip_hash` and zero PHI/PII).
4. **User Profiles Module**:
   - Implement `modules/profiles/` (`UserProfile` model, strict Pydantic v2 schemas, service, `/api/v1/profiles/me` routes).
5. **Database Migrations (`alembic/`)**:
   - Configure `alembic.ini` and `alembic/env.py`; generate initial migration `0001_initial_auth_identity_profiles.py`.
6. **Automated Test Suite (`backend/tests/` — Step 5, Module-Wise)**:
   - Organize tests by module (`tests/core/`, `tests/identity/`, `tests/auth/`, `tests/authz/`, `tests/audit/`, `tests/profiles/`, `tests/migrations/`) so each module is independently runnable (`pytest tests/auth`, `pytest tests/profiles`, etc.).
   - Cover password auth, Google OAuth 2.0 (mocked provider + invalid/unverified token cases), JWT expiry/tampering, refresh rotation & reuse-family revocation, logout/logout-all, rate limiting, cross-user isolation, soft delete + immediate access block + purge, profile CRUD/validation, HIPAA audit log generation & production config/hashing/log-redaction validation, and Alembic migrations.
   - Record results in `docs/handoffs/backend-foundation/TEST_REPORT.md`.
7. **Security & Architecture Review (Step 6) + Fixes (Step 7)**:
   - Reviewer audits against `code-review` and `security-performance-review`, recording severity-ranked findings in `docs/handoffs/backend-foundation/REVIEW.md`.
   - Developer fixes any issues; Tester/Reviewer re-verify.
8. **Documentation Update (Step 8)**:
   - Update `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, create `docs/FRONTEND_INTEGRATION.md`, and write `docs/handoffs/backend-foundation/README.md`.
   - Request **Step 9 Human Approval** before closing.

---

## 7. Risks & Mitigations

- **Docker/Postgres availability during local testing**: `docker` is not currently in `PATH`. If Docker Desktop is not running at Step 5, migration/PostgreSQL integration tests must either run against a started PostgreSQL container or clearly report PostgreSQL-specific coverage status without faking PostgreSQL pass results.
- **Google OAuth account linking**: Never link an external Google account to an existing email unless Google asserts `email_verified=True` and the user is active (`deleted_at is None`).
- **Token replay / stolen refresh token**: Mitigated via single-use rotation + `family_id` revocation upon reuse detection.
- **Unexpired JWT after account deletion**: Mitigated by checking `user.is_active` and `user.deleted_at is None` inside `get_current_active_user` on every request.

---

## 8. Acceptance Criteria

- [ ] `backend/` modular monolith structure cleanly separates routes, schemas, services, and models across `core`, `identity`, `auth`, `authz`, and `profiles`.
- [ ] Email/password + Google OAuth 2.0 + JWT access + rotating refresh sessions + session revocation work end-to-end.
- [ ] Passwords (Argon2id), refresh tokens (keyed HMAC-SHA256), and log/audit identifiers (HMAC-SHA256 `actor_hash`/`ip_hash`) are hashed; `audit_logs` records auth/profile/deletion events without PII/PHI; production config fails fast on missing/weak secrets or insecure CORS.
- [ ] Soft delete immediately revokes all sessions, blocks further access, and sets `purge_after` with a working purge routine.
- [ ] Profile endpoints enforce authenticated ownership and reject client-supplied `user_id` manipulation.
- [ ] Alembic initial migration upgrades/downgrades cleanly.
- [ ] All Pytest suites pass after final edits and `TEST_REPORT.md`, `REVIEW.md`, `FRONTEND_INTEGRATION.md`, `ARCHITECTURE.md`, `ROADMAP.md`, and `docs/handoffs/backend-foundation/README.md` are verified.

---

> **Approval Required (Step 3):** Confirm to proceed with Step 4 implementation using this plan.
