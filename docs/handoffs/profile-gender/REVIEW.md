# Step 6 & 7 Review: Optional `gender` Field in Create Account & User Profile (`profile-gender`)

**Verdict:** `Approved` *(after Step 7 fixes & re-verification)*  
**Initial Step 6 Verdict:** `Changes Requested`

**Reviewers:**
- Step 6 Audit: `reviewer` (`Profile Gender Reviewer`, conversation `dd2d9661-e87b-476b-aec6-3aa5516b9568`)
- Step 7 Re-Verification: `reviewer` (`Profile Gender Re-Verifier`, conversation `c9fad535-8259-4625-ac8d-8846cf8de2ae`)

---

## Step 7 Re-Verification Summary (`Approved`)

Both findings (#1–#2) were fixed and verified resolved:
1. **#1 (Medium) Structured log redaction for `gender` — Resolved** (`backend/app/core/logging.py:35`, `backend/tests/core/test_config_security.py:109,119-120`)
2. **#2 (Low) Migration check/step-down & `ProfileScreen` toggle-to-clear test coverage — Resolved** (`backend/tests/migrations/test_migrations.py:34-52`, `frontend/tests/features/profile/profile.test.tsx:140-166`)

---

## Initial Step 6 Findings Archive (`Changes Requested`)

### Medium

1. **Omitted `gender` key in structured log redaction list (`_SENSITIVE_KEYS`)** (`backend/app/core/logging.py:11-41`)
   - Every other `UserProfile` demographic/health field is in `_SENSITIVE_KEYS`, whereas `"gender"` was missing. Add `"gender"` to `_SENSITIVE_KEYS` and verify `sanitize_log_value("gender", "non_binary") == "[REDACTED]"`.

### Low

2. **Minor test coverage gaps (`ck_profile_gender` / `downgrade -1` and `ProfileScreen` toggle-to-clear)** (`backend/tests/migrations/test_migrations.py`, `frontend/tests/features/profile/profile.test.tsx`)
   - Assert `"ck_profile_gender"` in `inspector.get_check_constraints("user_profiles")` and exercise `command.downgrade(alembic_cfg, "-1")` -> `command.upgrade(alembic_cfg, "head")` in `test_migrations.py`.
   - Assert `accessibilityState.selected` on the loaded `"Male"` chip in `profile.test.tsx` and toggle it off (`{ selected: false }`) to verify `gender: null` submission.
