# Health Track — Shared Project Instructions

> **Source of truth** for all AI coding agents (Antigravity, Claude Code, Codex, Cursor, etc.). Tool-specific behavior lives in tool adapters (such as `GEMINI.md`).

## 1. Project Overview

**Health Track** is a solo-developer health-tech application covering user health profiles, daily wellness tracking (hydration, steps/activity, sleep, period, calories/nutrition, weight, exercise, meals), AI food recognition, an AI health assistant, personalized health insights, history/progress, and reminders/notifications.

- **Product scope & safety rules**: [docs/PRODUCT.md](docs/PRODUCT.md)
- **System architecture & stack**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Milestones & progress**: [docs/ROADMAP.md](docs/ROADMAP.md)
- **Multi-agent workflow & handoffs**: [docs/WORKFLOW.md](docs/WORKFLOW.md)

*Current state:* `backend/` contains the FastAPI + PostgreSQL modular monolith foundation (auth, identity, audit, profiles); `frontend/` contains the React Native + Expo mobile foundation (auth, Google SSO, SecureStore, profiles). Never invent files, frameworks, or commands that do not exist in the repository.

## 2. Core Coding Principles (Karpathy-Inspired)

1. **Think before coding**: Do not assume or hide confusion. Surface ambiguities, missing requirements, and tradeoffs before writing code.
2. **Simplicity first**: Write the minimum code that solves the requested problem. Avoid speculative features, premature abstractions, single-use wrappers, and unrequested configurability.
3. **Surgical changes**: Touch only what the task requires. Match existing style, leave unrelated code untouched, and remove only unused imports/variables/code created by your own edits.
4. **Goal-driven execution**: Convert tasks into verifiable success criteria (reproducing tests, assertions, type/lint checks) and verify them before claiming completion.

## 3. Health-Tech Privacy, Security & Safety Rules

- **No medical diagnosis or unvalidated medical advice**: AI food recognition, AI health assistant, and personalized insights are informational wellness tools only. They must never diagnose conditions, recommend treatments/dosages, or present uncertain estimates as clinical fact.
- **Sensitive health data protection**: Treat profiles, biometrics, sleep, cycle/period, nutrition, and AI chat logs as sensitive personal health data. Enforce authentication, authorization, strict server-side input validation, least-privilege data access, and avoid logging raw health data or secrets.
- **Fail safely**: Handle AI/external API errors gracefully without fabricating health metrics or exposing internal stack traces.

## 4. Development Lifecycle & Approval Gates

All feature work follows this 9-step lifecycle:

1. **Requirement analysis** (`planner`)
2. **Planning** (`planner`) -> writes/updates plan in `docs/handoffs/`
3. **Human approval** *(required before any implementation)*
4. **Implementation** (`developer`)
5. **Automated testing** (`tester`) -> writes/runs tests and records report
6. **Code review** (`reviewer`) -> produces severity-ranked findings
7. **Fixes** (`developer` + re-verification by `tester`/`reviewer`)
8. **Documentation update** (`documenter`)
9. **Human approval for final completion** *(required before closing)*

### Hard Guardrails
- **No autonomous commits, pushes, deployments, or destructive operations** (`rm -rf`, DB drops, force resets) without explicit user approval.
- **No unverified handoffs**: Never assume another agent's output is complete or passing—verify files, diffs, and test outputs directly.
- **Scope discipline**: Only implement approved requirements.

## 5. Agent Roles & Context Continuity

| Role | Agent File | Primary Responsibility |
| :--- | :--- | :--- |
| Planner | `.agents/agents/planner.md` | Analyze requirements & architecture; produce plan; never implement |
| Developer | `.agents/agents/developer.md` | Implement approved plan surgically; run relevant tests |
| Tester | `.agents/agents/tester.md` | Write unit/integration tests; test edge cases; verify fixes |
| Reviewer | `.agents/agents/reviewer.md` | Audit quality, security, privacy, performance, and coverage |
| Documenter | `.agents/agents/documenter.md` | Update `docs/` and progress only for verified work |

When switching agents or models, hand off state through documented files in `docs/handoffs/` (plan, test report, review findings) and keep `docs/ROADMAP.md` current so context is never trapped in chat history.
