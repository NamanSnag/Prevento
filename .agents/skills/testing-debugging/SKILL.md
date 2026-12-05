---
name: testing-debugging
description: >-
  Designs unit and integration tests, identifies health-tech edge cases,
  reproduces bugs with failing tests, executes test suites, and verifies fixes.
  Use during Step 5 testing, debugging failures, or Step 7 fix verification.
  Don't use for architectural planning (use feature-planning).
---

# Testing and Debugging

## When to Use
- Step 5 (Automated testing) for new features or changes.
- Debugging reported failures or regressions.
- Step 7 (Fix verification) after Developer updates.

## Execution Procedure
1. **Derive test cases from requirements**:
   - Read `PLAN.md` and changed modules to list happy paths, boundary conditions, invalid inputs, and failure modes.
   - Include Health Track specifics: cross-user authorization denial, unit/date/timezone boundaries (midnight meal/hydration/sleep rollover, cycle dates), empty states, and AI timeout/malformed-response fallbacks.
2. **Reproduce before fixing (for bugs)**:
   - Write a minimal failing test (or deterministic reproduction command) that isolates the bug before any fix is applied.
3. **Write focused tests**:
   - Keep tests independent, deterministic, and aligned with the project's existing test framework (mock external AI providers; avoid brittle UI snapshots).
4. **Execute & verify**:
   - Run the full relevant test suite (and lint/typecheck if configured) after the latest code edit.
   - Never relax assertions or skip tests to force a green run.
5. **Document results**:
   - Write `docs/handoffs/<feature-slug>/TEST_REPORT.md` with exact commands run, pass/fail counts, failing tracebacks, and edge cases tested.

## Verification
- Confirm every reported pass/fail result comes from a command executed *after* the most recent edit, with exact scope clearly stated.
