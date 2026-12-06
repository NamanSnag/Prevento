# Health Track

Personal health & wellness tracking application (solo-developer workspace).

## Repository Layout

- `frontend/` — React Native + Expo mobile app (auth, Google SSO, SecureStore, profile UI)
- `backend/` — FastAPI + PostgreSQL modular monolith backend (auth, identity, audit, profiles)
- `docker-compose.yml` — Local PostgreSQL 16 + FastAPI container setup
- `docs/` — Project & workflow documentation:
  - [Product Context](docs/PRODUCT.md)
  - [Architecture](docs/ARCHITECTURE.md)
  - [Frontend Integration Guide](docs/FRONTEND_INTEGRATION.md)
  - [Roadmap & Progress](docs/ROADMAP.md)
  - [AI Development Workflow & Agent Switching](docs/WORKFLOW.md)
- `AGENTS.md` — Shared, tool-agnostic AI agent instructions and coding principles
- `GEMINI.md` — Antigravity/Gemini-specific adapter
- `.agents/` — Antigravity custom agents (`.agents/agents/*.md`) and reusable skills (`.agents/skills/*/SKILL.md`)

## Backend Quick Start

```bash
cd backend
cp .env.example .env   # if not already created
uv sync
uv run pytest -v
```

With Docker installed:

```bash
docker compose up --build
```
