# Step 6 & 7 Review: `icon-load-animation` (`preva.` App Icon, Native Splash & Load Animation)

**Verdict:** `Approved` *(after Step 7 fixes & re-verification)*  
**Initial Step 6 Verdict:** `Changes Requested`

**Reviewers:**
- Step 6 Audit: `reviewer` (`Icon and Splash Animation Reviewer`, conversation `1d626a40-f364-4113-9135-48ddbccfc37c`)
- Step 7 Re-Verification: `reviewer` (`Icon and Splash Re-Verifier`, conversation `ae6583e8-ee5f-4490-a3ae-65117e4186d2`)

---

## Step 7 Re-Verification Summary (`Approved`)

All 5 findings (#1–#5) were fixed and independently verified by `Icon and Splash Re-Verifier`:
1. **#1 (Medium) Exit `useEffect` cleanup & `exitStartedRef` reset — Resolved** (`AppLaunchOverlay.tsx#L169-L206`)
2. **#2 (Medium) `hideNativeSplashSafely` sync/async safety & exit fallback — Resolved** (`AppLaunchOverlay.tsx#L56-L66,L175,L218`)
3. **#3 (Medium) Asset alpha channels & `android-icon-monochrome.png` quality — Resolved** (`sips -g hasAlpha` + clean anti-aliased white silhouette)
4. **#4 (Low) `favicon.png` wired in `app.json` — Resolved** (`web.favicon`)
5. **#5 (Low) Accessibility hiding & expanded test coverage — Resolved** (`accessibilityElementsHidden`, `importantForAccessibility`, `app-launch-overlay.test.tsx`)

---

## Initial Step 6 Findings Archive (`Changes Requested`)

### Medium

1. **Exit `useEffect` cleanup + unreset `exitStartedRef` can strand `AppLaunchOverlay` mounted** (`frontend/src/components/AppLaunchOverlay.tsx#L157-L189`)
   - Setting `exitStartedRef.current = true` while effect cleanup sets `active = false` and clears `fallbackTimer` without stopping the exit animation or resetting `exitStartedRef.current` can strand the overlay mounted under StrictMode/dependency changes during fade-out.
2. **`SplashScreen.hideAsync()` lacks sync `try/catch` and an exit fallback if `onLayout` has not fired** (`frontend/src/components/AppLaunchOverlay.tsx#L195-L201`)
   - `handleLayout` only catches async promise rejection and `hideAsync()` is not called on exit if `onLayout` had not yet fired.
3. **Unverified alpha channel on icon PNGs & visual defect in `android-icon-monochrome.png`** (`frontend/assets/*.png`)
   - Verify `sips -g hasAlpha` across all assets (`icon.png` -> `no`; `splash-icon.png`, `android-icon-foreground.png`, `android-icon-monochrome.png` -> `yes`), and make `android-icon-monochrome.png` a smooth anti-aliased silhouette on transparent canvas.

### Low

4. **`favicon.png` created per plan but unreferenced in `frontend/app.json`** (`frontend/app.json`)
   - Add `"web": { "favicon": "./assets/favicon.png" }`.
5. **Accessibility & test-coverage gaps in `AppLaunchOverlay`** (`frontend/src/components/AppLaunchOverlay.tsx`, `frontend/tests/components/app-launch-overlay.test.tsx`)
   - Hide decorative `leafBadge` from screen readers (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`), add tests for `pointerEvents="none"` on exit, rejected native `SplashScreen`/`AccessibilityInfo` calls, explicit Reduce Motion `Animated.spring` skip, and `useAuthStore` cleanup in `afterEach`.
