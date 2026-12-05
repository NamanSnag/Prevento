---
name: security-performance-review
description: >-
  Audits Health Track changes for security, personal health data privacy, AI
  clinical-safety guardrails, and performance bottlenecks. Use alongside
  code-review for backend endpoints, auth, health trackers, and AI features.
  Don't use for pure CSS/copy edits with no data or logic changes.
---

# Security, Privacy, AI Safety & Performance Review

## When to Use
- Reviewing authentication, user profiles, period/sleep/biometric/nutrition trackers, reminders, or AI features (food recognition, assistant, insights).

## Execution Procedure
1. **Authentication & Authorization**:
   - Verify every endpoint/query scopes data to the authenticated user (`userId` ownership check, no IDOR).
   - Verify password/token handling, session expiration, and rate limiting on auth/AI routes.
2. **Health Data Privacy & Validation**:
   - Check strict server-side schema validation and sanitization on all inputs.
   - Ensure sensitive health metrics, cycle notes, tokens, and raw AI prompts are excluded from logs, analytics leaks, and client error messages.
3. **Clinical & AI Safety**:
   - Confirm AI food recognition requires user confirmation/editing and labels nutrition as estimates.
   - Confirm AI health assistant & insights avoid medical diagnoses, prescriptions, or unvalidated clinical claims, and handle urgent symptoms safely.
   - Check prompt-injection resistance when user-supplied meal/note text enters AI prompts.
4. **Performance & Resource Discipline**:
   - Check for N+1 database queries, unbounded history queries (missing pagination/date-range limits), oversized payloads, missing timeouts on AI calls, and unnecessary frontend re-renders.
5. **Report findings**: Assign `Critical` / `High` / `Medium` / `Low` severity with concrete remediation steps in `REVIEW.md`.

## Verification
- Confirm every security, privacy, AI-safety, and performance check was traced directly against the inspected code paths and dependencies.
