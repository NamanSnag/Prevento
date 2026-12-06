# Health Track — Roadmap & Progress

## Current Phase
- **Phase 0: AI Workflow & Foundation Setup** — *Complete*
- **Phase 1: Backend Foundation & Authentication (`backend-foundation`)** — *Done*
- **Phase 1B: Mobile Frontend & Auth (`frontend-auth`)** — *Implemented, tested (`17` Jest + `48` Pytest passed), and review-approved; awaiting Step 9 human approval.*
- **Phase 1C: Botanical `preva.` Auth UI, Theme System & Zustand State (`ui-theme-zustand`)** — *Implemented, tested (`9` Jest suites / `25` tests, `tsc --noEmit`, `expo lint` passed), and review-approved; awaiting Step 9 human approval.*
- **Phase 1D: App Icon, Native Splash & Load Animation (`icon-load-animation`)** — *Implemented, prebuilt (`expo prebuild --clean`), tested (`10` Jest suites / `29` tests, `tsc --noEmit`, `expo lint` passed), and review-approved; awaiting Step 9 human approval.*
- **Phase 1E: Optional `Gender` in Create Account & Profile (`profile-gender`)** — *Done* (Step 9 approved)
- **Next Milestone:** Begin the first health tracking module (e.g., Hydration or Weight Tracking across backend + mobile).

## Feature Backlog (From `docs/PRODUCT.md`)

| Domain | Status | Active Plan / Handoff | Notes |
| :--- | :--- | :--- | :--- |
| Core Stack & Auth / Health Profiles | Done | [backend-foundation](handoffs/backend-foundation/README.md) | FastAPI + SQLAlchemy + Alembic + JWT + Google OAuth + Audit + Profiles |
| Mobile App Shell & Auth (`frontend/`) | Awaiting Approval (Step 9) | [frontend-auth](handoffs/frontend-auth/README.md) | React Native + Expo Router + SecureStore + Google SSO + Profile UI |
| Mobile UI Theme & Zustand State (`frontend/`) | Awaiting Approval (Step 9) | [ui-theme-zustand](handoffs/ui-theme-zustand/README.md) | `preva.` botanical login/signup UI, `@/theme` tokens, `useAuthStore`, `useProfileStore` |
| App Icon, Splash & Load Animation (`frontend/`) | Awaiting Approval (Step 9) | [icon-load-animation](handoffs/icon-load-animation/README.md) | Soft mint botanical icons, `expo-splash-screen`, `AppLaunchOverlay`, Reduce Motion & CNG prebuild |
| Optional Profile Gender (`profile-gender`) | Done | [profile-gender](handoffs/profile-gender/README.md) | Optional `gender` field in `UserProfile` (Alembic `0004`), Create Account & Profile UI, log redaction |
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
- **2026-12-06 — `profile-gender`**: Added nullable `gender` on `UserProfile` (`0004_profile_gender` + `ck_profile_gender` + `_SENSITIVE_KEYS` log redaction), `useAuthStore.signUpWithPassword` sync, and optional 4-option `Gender (Optional)` pills in Create Account and ProfileScreen (`51` Pytest + Ruff, `10` Jest suites / `29` tests, `tsc`, `expo lint` passed, Reviewer `Approved`, Step 9 approved).
