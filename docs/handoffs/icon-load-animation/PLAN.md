# Implementation Plan: `preva.` App Icon, Native Splash & Load Animation (`icon-load-animation`)

- **Milestone:** `icon-load-animation` (Phase 1D — Mobile Branding & Launch Experience)
- **Stage:** Step 2 — Planning (**Awaiting Step 3 Human Approval**)
- **Date:** 2026-12-06

---

## 1. Goal & Confirmed Decisions

Replace the default Expo template icons and plain `ActivityIndicator` startup state with cohesive `preva.` botanical branding across iOS, Android, and launch startup:

1. **App Icon Aesthetic (Confirmed):** **Soft Mint Botanical** — rich `#149A57` -> `#0E3A26` asymmetric leaf mark centered on a `#E8F6EE` soft mint backdrop (matching `preva.` `@/theme` tokens and Login UI), plus transparent splash emblem, Adaptive Icon layers, monochrome mask, and web favicon.
2. **Load Animation Architecture (Confirmed):** **Native Splash -> Smooth Botanical Animated Overlay** using `expo-splash-screen` + built-in React Native `Animated` (`useNativeDriver: true`) with OS **Reduce Motion** (`AccessibilityInfo.isReduceMotionEnabled()`) support — avoiding heavy third-party native animation binaries while ensuring a zero-flicker transition during `useAuthStore.bootstrap()`.
3. **Native Prebuild Sync (Confirmed):** Regenerate `frontend/ios/` and `frontend/android/` (gitignored CNG folders) via `npx expo prebuild --clean` after updating `frontend/assets/` and `frontend/app.json`.

---

## 2. Visual & Motion Design Specification

### 2.1 App Icon & Static Splash Assets (`frontend/assets/`)
All assets derive from `frontend/src/theme/tokens.ts` (`brandMint: "#E8F6EE"`, `brandPrimary: "#149A57"`, `brandDeep: "#0E3A26"`, `background: "#F6FAF7"`):
- `assets/icon.png` (`1024x1024` RGB PNG, opaque as required for App Store Connect): Soft `#E8F6EE` mint canvas with centered emerald botanical leaf emblem and generous padding so iOS squircle masking crops cleanly.
- `assets/splash-icon.png` (`1024x1024` RGBA PNG, transparent background): Crisp emerald leaf emblem + subtle `preva.` wordmark centered inside the native splash safe zone, rendered over `backgroundColor: "#F6FAF7"`.
- `assets/android-icon-foreground.png` (`1024x1024` RGBA PNG, transparent): Botanical leaf centered strictly within the inner ~60–66% Adaptive Icon safe zone so launcher circle/squircle masks never clip leaf tips.
- `assets/android-icon-background.png` (`512x512` RGB PNG): Matching subtle `#E8F6EE` mint background layer (and `"backgroundColor": "#E8F6EE"` in `app.json`).
- `assets/android-icon-monochrome.png` (`432x432` RGBA PNG): Single-color crisp white leaf silhouette on transparent canvas for Android 13+ themed icons.
- `assets/favicon.png` (`48x48` RGBA PNG): Rounded mint tile + emerald leaf mark for web/dev previews.

### 2.2 Startup & Load Animation Flow (`AppLaunchOverlay`)
1. **Module Load (Native Splash Hold):** `SplashScreen.preventAutoHideAsync()` is called safely at module scope in `frontend/src/app/_layout.tsx` (wrapped with `.catch(() => {})` so headless/test environments never throw).
2. **First Frame Handoff:** `<AppLaunchOverlay />` renders immediately over `<Stack />` in `RootLayout` on `colors.background` (`#F6FAF7`) with soft `BotanicalBackdrop` (`variant="hero"`) and centered `preva.` leaf lockup + `"Prevent today. Live better."`. On `onLayout`, it calls `SplashScreen.hideAsync()` cleanly without any white/blank flash.
3. **Botanical Entrance & Bootstrap Sync:**
   - **Standard Motion:**
     - Leaf badge springs gently from `scale(0.84), rotate(-6deg), opacity(0)` to `scale(1), rotate(0deg), opacity(1)`.
     - Wordmark + tagline fade and translate upward (`translateY: 12 -> 0`).
     - Soft subtle breathing scale (`1.0 <-> 1.03`) while `useAuthStore.bootstrap()` finishes restoring/refreshing session tokens in the background.
   - **Reduced Motion (`AccessibilityInfo.isReduceMotionEnabled()`):** Skips scale/rotate/translate transforms and shows the static centered `preva.` lockup cleanly until ready to fade out.
4. **Exit & Non-Blocking Guarantee:**
   - Tracks two conditions: `minBeatDone` (`~650ms` after mount so the entrance feels intentional rather than a 50ms blink when session load is instant) and `authReady` (`useAuthStore.status !== "loading"`).
   - Once both are true (plus an unconditional safety timeout guard if animations stall), `AppLaunchOverlay` runs a smooth `opacity: 1 -> 0` exit fade (`220ms`, with `pointerEvents="none"` during exit so screen touches are never blocked) and unmounts cleanly once finished.
   - Underneath in `src/app/index.tsx`, while `status === "loading"`, render a plain `colors.background` container instead of a competing spinner so there is zero double-loader visual noise.

---

## 3. Health-Tech Privacy, Security & Safety Boundaries

- **Zero PHI/PII during launch:** `AppLaunchOverlay` renders only non-identifying `preva.` brand visuals and tagline (`"Prevent today. Live better."`); no email, name, health metrics, or tokens are read or displayed.
- **No auth/token interference:** `useAuthStore.bootstrap()` runs concurrently in `_layout.tsx`; offline/timeout refresh preservation and generation-guarded session logic remain completely unchanged.
- **Safe failure & non-blocking UX:** Calling `SplashScreen.preventAutoHideAsync()` / `hideAsync()` and reading `AccessibilityInfo` are wrapped in safe `try/catch` guards so startup can never hang or crash if native modules fail.

---

## 4. Ordered Implementation Tasks

1. **Dependencies & Expo Config:**
   - Install `expo-splash-screen` in `frontend/` (`npx expo install expo-splash-screen` / `--legacy-peer-deps` if needed for the existing `react`/`react-dom` peer mismatch).
   - Update `frontend/app.json` to add the `"expo-splash-screen"` plugin (`image: "./assets/splash-icon.png"`, `imageWidth: 180`, `resizeMode: "contain"`, `backgroundColor: "#F6FAF7"`) and update `"android.adaptiveIcon.backgroundColor"` to `"#E8F6EE"`.
2. **Generate & Validate Brand Assets (`frontend/assets/`):**
   - Generate crisp `preva.` botanical artwork (`image-generator`) and produce exact-dimension PNGs (`icon.png`, `splash-icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `favicon.png`) verified via `sips`.
3. **Implement `AppLaunchOverlay` & Wire Startup Flow:**
   - Create `frontend/src/components/AppLaunchOverlay.tsx` using `@/theme` tokens, `BotanicalBackdrop`, `Animated`, and `AccessibilityInfo` Reduce Motion handling.
   - Update `frontend/src/app/_layout.tsx` to configure `SplashScreen.preventAutoHideAsync()`, pass `isBootstrapping={status === "loading"}` to `<AppLaunchOverlay />`, and preserve existing `setOnSessionExpired` + `bootstrap()` lifecycle.
   - Update `frontend/src/app/index.tsx` to render an unobtrusive `colors.background` placeholder while `status === "loading"`.
4. **Native Prebuild Sync:**
   - Run `cd /Users/apple/Desktop/trackers/frontend && npx expo prebuild --clean` (checking CocoaPods / native asset generation) so `ios/` and `android/` native splash storyboards, drawables, and `AppIcon` assets reflect `app.json` and `frontend/assets/`.
5. **Automated Tests & Verification:**
   - Update `frontend/tests/setup.ts` to mock `expo-splash-screen` (`preventAutoHideAsync`, `hideAsync`).
   - Add `frontend/tests/components/app-launch-overlay.test.tsx` and update/add layout tests verifying:
     - `SplashScreen.hideAsync()` fires on overlay layout.
     - Overlay stays visible while `isBootstrapping` is `true` and unmounts after `isBootstrapping` flips to `false` and animations complete.
     - `AccessibilityInfo.isReduceMotionEnabled()` skips spring/translate motion cleanly.
     - Root `_layout.tsx` triggers `bootstrap()` and passes auth loading state cleanly.
   - Run `npm test -- --verbose`, `npx tsc --noEmit`, and `npx expo lint` (and verify asset dimensions + `prebuild` output).

---

## 5. Files Expected to Be Created or Modified

- **Created / Replaced Assets:**
  - `frontend/assets/icon.png`
  - `frontend/assets/splash-icon.png`
  - `frontend/assets/android-icon-foreground.png`
  - `frontend/assets/android-icon-background.png`
  - `frontend/assets/android-icon-monochrome.png`
  - `frontend/assets/favicon.png`
- **Created Code & Tests:**
  - `frontend/src/components/AppLaunchOverlay.tsx`
  - `frontend/tests/components/app-launch-overlay.test.tsx`
- **Modified Config, Code & Tests:**
  - `frontend/package.json` & `frontend/package-lock.json` (`expo-splash-screen`)
  - `frontend/app.json` (`expo-splash-screen` plugin + `#E8F6EE` adaptive background)
  - `frontend/src/app/_layout.tsx`
  - `frontend/src/app/index.tsx`
  - `frontend/tests/setup.ts`
- **Regenerated Native Folders (gitignored):**
  - `frontend/ios/` and `frontend/android/` via `npx expo prebuild --clean`
- **Out of Scope:**
  - Changes to `backend/` APIs, Zustand auth/profile store logic, or screen routes.

---

## 6. Acceptance Criteria (Steps 5–7)

1. All 6 PNG assets exist in `frontend/assets/` with valid dimensions matching Expo iOS/Android/Web specs and `#E8F6EE`/`#F6FAF7` botanical styling.
2. `frontend/app.json` validates cleanly with `expo-splash-screen` configured and `npx expo prebuild --clean` completes cleanly regenerating native icon & splash resources.
3. `AppLaunchOverlay` smoothly hides native splash on layout, animates `preva.` while `bootstrap()` runs, supports OS Reduce Motion, and unmounts cleanly without blocking user interaction.
4. Full frontend test suite (`npm test -- --verbose`), strict `tsc --noEmit`, and `npx expo lint` pass with 0 errors.
