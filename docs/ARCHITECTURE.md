# Health Track — Architecture

## Current Repository State

- `frontend/` — **empty** (application not yet scaffolded; stack TBD)
- `backend/` — **initialized** modular monolith (`Python 3.12+`, `FastAPI`, `SQLAlchemy 2.x`, `Alembic`, `PostgreSQL`)
- `docker-compose.yml` — PostgreSQL 16 + FastAPI backend container orchestration
- `docs/` — product, architecture, roadmap, workflow, frontend integration, and handoff documentation
- `.agents/` — Antigravity custom agents and reusable skills

## Technology Stack

- **Frontend**: *TBD (awaiting user decision & planning approval)*
- **Backend / API**: Python 3.12+, FastAPI, Uvicorn, Pydantic v2 (`pydantic-settings`), `uv`
- **Database / Storage**: PostgreSQL 16 (`psycopg[binary]`), SQLAlchemy 2.x, Alembic
- **Authentication & Security**: `PyJWT` (short-lived access JWTs), `argon2-cffi` (Argon2id password hashing), `google-auth` + `httpx` (Google OAuth 2.0 PKCE + ID token verification), keyed HMAC-SHA256 refresh tokens & audit pseudonyms
- **AI Services**: *TBD (food recognition & health assistant providers/boundaries not yet implemented)*
- **Testing & Quality**: Pytest (`pytest`, `pytest-cov`), Ruff

## Backend Modular Monolith (`backend/app/`)

```text
app/
├── main.py                  # FastAPI factory, TrustedHostMiddleware, CORS, safe 500 handler, /health
├── core/                    # Config/prod guardrails, DB engine/session, redacting JSON logs, crypto, rate limit
└── modules/
    ├── identity/            # User, UserIdentity, GET/DELETE /api/v1/users/me, soft-delete & retention purge
    ├── auth/                # Register, login, Google OAuth 2.0 (single-use OAuthState), rotating RefreshSession
    ├── authz/               # get_current_user, get_current_active_user, ensure_owner
    ├── audit/               # Append-only AuditLog (HMAC actor_hash/ip_hash, fixed detail_code, zero PHI)
    └── profiles/            # UserProfile (GET/PATCH /api/v1/profiles/me) scoped by current_user.id
```

### Module Boundaries & Future Health Modules
Every future health tracking module (`meals`, `hydration`, `steps_activity`, `sleep`, `period`, `nutrition`, `weight`, `exercise`) must live under `backend/app/modules/<domain>/` (`models.py`, `schemas.py`, `service.py`, `router.py`) and depend only on:
- `app.core.database.Base` and `app.core.database.get_db`
- `app.modules.authz.dependencies.get_current_active_user`
- `app.modules.authz.ownership.ensure_owner`
- `app.modules.audit.service.record_audit_event`

Never trust client-supplied `user_id` values; derive ownership strictly from `current_user.id` and enforce `extra="forbid"` on write schemas.

## Security, Privacy & HIPAA Technical Safeguards

- **Production hashing**: Passwords hashed via Argon2id; refresh tokens hashed via keyed HMAC-SHA256 (`TOKEN_HASH_PEPPER`); OAuth state tokens hashed via keyed HMAC-SHA256 (`OAUTH_STATE_SECRET`); log and audit identifiers (`actor_hash`, `ip_hash`) pseudonymized via keyed HMAC-SHA256 (`AUDIT_HASH_KEY`).
- **Log & error safety**: `JsonLogFormatter` redacts sensitive keys, compound secret/email/token keys, Bearer tokens, DB URL credentials, and exception tracebacks.
- **Session & deletion safety**: Refresh tokens are single-use within a `family_id`; reuse revokes the entire family. Soft-deleted accounts (`is_active=False`, `deleted_at`, `purge_after`) immediately revoke all sessions and are blocked on every authenticated request via `get_current_active_user`.
- **Production fail-fast**: `ENVIRONMENT=production` rejects `DEBUG=True`, weak/reused cryptographic keys, placeholder Google credentials, wildcard CORS/hosts, and non-SSL PostgreSQL settings.
- **HIPAA boundary**: Application controls implement technical safeguards (authentication, ownership isolation, session expiration/revocation, hashed audit trail, log redaction). Production HIPAA compliance also requires encrypted PostgreSQL volumes, TLS termination, KMS secret management, and signed BAAs with infrastructure/AI providers.

## Architecture Change Log

| Date | Change | Approved Plan | Notes |
| :--- | :--- | :--- | :--- |
| Initial | Created baseline architecture doc (`TBD` stack) | Setup | `frontend/` and `backend/` empty |
| 2026-12-05 | Implemented backend modular monolith foundation & auth | [PLAN.md](handoffs/backend-foundation/PLAN.md) | 45 tests passing on SQLite; live Postgres 16 check pending Docker |
