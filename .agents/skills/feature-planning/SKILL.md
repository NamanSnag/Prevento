---
name: feature-planning
description: >-
  Turns a Health Track feature request into a structured, testable implementation
  plan with task breakdown, dependencies, risks, and human approval gates. Use
  during requirement analysis and planning before writing application code.
  Don't use for implementing already-approved plans (use feature-implementation).
---

# Feature Planning

## When to Use
- Starting a new Health Track feature, domain module, API integration, or major change.
- Whenever requirements need decomposition and human sign-off before coding.

## Execution Procedure
1. **Gather context**: Read `AGENTS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, and inspect relevant `frontend/` and `backend/` files.
2. **Clarify ambiguities**: Surface unclear requirements, UX/unit choices, data retention rules, or stack decisions. Ask the user before locking assumptions.
3. **Assess Health Track safety & privacy**:
   - Identify PII/PHI fields (biometrics, cycle, nutrition, AI chat logs) and required ownership/auth checks.
   - If AI is involved (food recognition, health assistant, insights), specify non-medical disclaimers, user-confirmation flows, and fallback handling.
4. **Decompose into small tasks**:
   - Break work into ordered, minimal, independently verifiable steps.
   - Explicitly list files expected to be created or modified, dependencies, and out-of-scope items.
5. **Define test & verification criteria**:
   - Specify unit tests, integration tests, and edge cases required for `tester` and `reviewer`.
6. **Write the plan artifact**:
   - Save to `docs/handoffs/<feature-slug>/PLAN.md` (create the folder if needed).
   - Stop and request **human approval (Step 3)** before any implementation begins.

## Verification
- Confirm `PLAN.md` covers goal, assumptions, file list, ordered tasks, risks/safety checks, and acceptance criteria, and contains zero speculative code implementations.
