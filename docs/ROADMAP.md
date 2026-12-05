# Health Track — Roadmap & Progress

## Current Phase
- **Phase 0: AI Workflow & Foundation Setup** — *Complete*
- **Phase 1: Backend Foundation & Authentication (`backend-foundation`)** — *Complete (Step 9 approved; `docker compose` + PostgreSQL 16 + Alembic `0001_initial` + `/health` verified live).*
- **Next Milestone:** Verify `docker compose up` against PostgreSQL 16 (when Docker is available) and select frontend stack / begin first health tracking module.

## Feature Backlog (From `docs/PRODUCT.md`)

| Domain | Status | Active Plan / Handoff | Notes |
| :--- | :--- | :--- | :--- |
| Core Stack & Auth / Health Profiles | Done | [backend-foundation](handoffs/backend-foundation/README.md) | FastAPI + SQLAlchemy + Alembic + JWT + Google OAuth + Audit + Profiles |
| Health Dashboard | Not started | — | Depends on core tracker APIs |
| Hydration Tracking | Not started | — | — |
| Steps & Activity Tracking | Not started | — | — |
| Sleep Tracking | Not started | — | — |
| Period Tracking | Not started | — | High privacy sensitivity |
| Calorie & Nutrition Tracking | Not started | — | — |
| Weight Tracking | Not started | — | — |
| Exercise Tracking | Not started | — | — |
| Meal Tracking | Not started | — | — |
| AI Food Recognition | Not started | — | Requires AI service boundary & user-edit confirmation |
| AI Health Assistant | Not started | — | Requires clinical safety guardrails |
| Personalized Health Insights | Not started | — | Depends on tracker history |
| Health History & Progress | Not started | — | — |
| Reminders & Notifications | Not started | — | — |

## Status Legend
- `Not started` -> `Planning` -> `Awaiting Approval` -> `In Progress` -> `Testing` -> `In Review` -> `Done`

## Completed Milestones Log
- **2026-12-05 — `backend-foundation`**: Modular monolith FastAPI + PostgreSQL foundation (`core`, `identity`, `auth`, `authz`, `audit`, `profiles`), Alembic `0001_initial`, `45 passed` module-wise Pytest suite (`93%` coverage), Reviewer `Approved`, Step 9 approved, and live Docker Compose (`postgres:16-alpine` + `alembic upgrade head` + `GET /health` `200 ok`) verified.
