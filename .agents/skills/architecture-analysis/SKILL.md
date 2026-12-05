---
name: architecture-analysis
description: >-
  Inspects the Health Track codebase, module boundaries, data flows, and
  external AI integrations to identify dependencies, constraints, and risks
  before planning or documenting changes. Don't use for writing unit tests or
  applying feature code edits.
---

# Architecture Analysis

## When to Use
- Before planning a new feature or choosing/extending a technology stack.
- When assessing cross-module impact across `frontend/`, `backend/`, persistence, or AI services.
- When updating `docs/ARCHITECTURE.md` after verified structural changes.

## Execution Procedure
1. **Verify actual repository state**: List directories and read configuration/entry files in `frontend/`, `backend/`, and `docs/ARCHITECTURE.md`. Never assume a framework or layer exists until observed.
2. **Map boundaries & data flow**:
   - Trace request paths: UI -> API boundary -> validation/auth -> domain logic -> storage / AI provider.
   - Note how user identity and record ownership are enforced.
3. **Evaluate against Health Track guardrails**:
   - Check that AI provider keys and clinical-safety prompts stay server-side in `backend/`.
   - Check that domain math (calories, hydration totals, cycle windows, insight aggregations) is decoupled from UI/framework glue.
   - Flag tight coupling, circular dependencies, or missing validation boundaries.
4. **Identify simplest integration path**:
   - Prefer extending existing patterns over introducing new abstractions, queues, or frameworks unless justified by concrete requirements.
5. **Summarize findings**: Report observed structure, dependencies, constraints, and concrete options with tradeoffs.

## Verification
- Confirm every file path, dependency, and boundary named in the analysis was directly observed in the repository.
