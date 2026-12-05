# Frontend Integration Guide — Health Track Backend v1

This document describes the verified HTTP API contract for `backend/` (`app/main.py`) so `frontend/` can integrate authentication, session rotation, user identity, and health profile management cleanly.

## Base URL & Health

- **Local API Base URL**: `http://localhost:8000`
- **Health Check**: `GET /health` -> `200 OK` `{"status": "ok"}` (or `503 Service Unavailable` `{"detail": "Database unavailable."}`).
- **CORS**: Explicit origins configured via `CORS_ALLOWED_ORIGINS` (default `http://localhost:3000`, `http://127.0.0.1:3000`) with `Authorization` and `Content-Type` headers allowed.

---

## Authentication Headers & Token Lifecycle

- **Access Token**: Short-lived Bearer JWT (`15` min default). Send on authenticated requests:
  ```http
  Authorization: Bearer <access_token>
  ```
- **Refresh Token**: Single-use opaque token (`14` days default). Every `POST /api/v1/auth/refresh` call rotates the refresh token and invalidates the previous token.
  - **Important for Frontend**: Serialize concurrent `401` refresh retries in one in-flight promise/lock! Presenting an already-rotated refresh token triggers reuse detection and revokes the entire session family (`401`).

---

## Endpoints

### 1. Email & Password Authentication
- **`POST /api/v1/auth/register`** -> `201 Created`
  - Request: `{"email": "user@example.com", "password": "min-8-chars-password"}`
  - Response: `{"access_token": "...", "refresh_token": "...", "token_type": "bearer", "expires_in": 900}`
  - Errors: `409 Conflict` (email exists), `422` (validation), `429` (`Retry-After` header).
- **`POST /api/v1/auth/login`** -> `200 OK`
  - Request: `{"email": "user@example.com", "password": "..."}`
  - Response: same `TokenPairResponse`.
  - Errors: `401 Unauthorized` (bad credentials), `403 Forbidden` (inactive/soft-deleted account), `429` (`Retry-After`).

### 2. Google OAuth 2.0 (Authorization Code + Server-Side PKCE)
1. **Start Login**: `GET /api/v1/auth/google/login` -> `200 OK`
   - Response: `{"authorization_url": "https://accounts.google.com/o/oauth2/v2/auth?...", "state": "<opaque-state>"}`
   - Errors: `503 Service Unavailable` if `GOOGLE_CLIENT_ID` is not configured; `429` if rate-limited.
   - Redirect the browser to `authorization_url`.
2. **Complete Callback**: Google redirects back to `GOOGLE_REDIRECT_URI` with `?code=...&state=...`.
   - Frontend sends: `POST /api/v1/auth/google/callback`
   - Request: `{"code": "...", "state": "..."}`
   - Response: `TokenPairResponse` (`200 OK`).
   - Note: `state` is single-use (`10` min TTL).
   - Errors: `401` (invalid/expired/replayed state or invalid Google token), `403` (soft-deleted account), `409` (an unverified password account already exists for that email).

### 3. Session Rotation & Revocation
- **`POST /api/v1/auth/refresh`** -> `200 OK`
  - Request: `{"refresh_token": "..."}`
  - Response: new `TokenPairResponse`.
  - Errors: `401` (expired, unknown, or reused token), `403` (inactive/deleted user), `429`.
- **`POST /api/v1/auth/logout`** -> `204 No Content`
  - Request: `{"refresh_token": "..."}` (revokes single session). Rate-limited (`429`).
- **`POST /api/v1/auth/logout-all`** -> `204 No Content`
  - Requires `Authorization: Bearer <access_token>`. Revokes all active sessions for the user. Rate-limited (`429`).

### 4. User Identity & Account Deletion
- **`GET /api/v1/users/me`** -> `200 OK`
  - Requires Bearer token.
  - Response: `{"id": "<uuid>", "email": "...", "is_active": true, "created_at": "..."}`
- **`DELETE /api/v1/users/me`** -> `200 OK`
  - Requires Bearer token. Soft-deletes account, immediately revokes all refresh sessions, and blocks future API/login calls.
  - Response: `{"status": "scheduled_for_deletion", "deleted_at": "...", "purge_after": "..."}`

### 5. User Health Profile
- **`GET /api/v1/profiles/me`** -> `200 OK`
  - Requires Bearer token. Auto-creates default profile if absent.
  - Response fields: `id`, `user_id`, `display_name`, `birth_year`, `height_cm`, `preferred_weight_unit` (`"kg" | "lb"`), `preferred_hydration_unit` (`"ml" | "oz"`), `activity_level` (`"sedentary" | "light" | "moderate" | "active" | "very_active" | null`), `daily_water_goal_ml`, `daily_step_goal`, `daily_calorie_goal`, `period_tracking_enabled`, `created_at`, `updated_at`.
- **`PATCH /api/v1/profiles/me`** -> `200 OK`
  - Requires Bearer token. Partial update of any subset of the editable fields above.
  - Rejects unknown fields (including `user_id`) with `422 Unprocessable Entity`, and rejects blank/whitespace-only `display_name`.
