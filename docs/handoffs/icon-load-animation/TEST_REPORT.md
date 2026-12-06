# Test Report: `preva.` App Icon, Native Splash & Load Animation (`icon-load-animation`)

- **Milestone:** `icon-load-animation` (Step 5 & Step 7 Fix Verification)
- **Date:** 2026-12-06
- **Toolchains:** Node `v26.7.0`, Expo SDK `~58.1.1`, `expo-splash-screen`, Jest + `jest-expo`, RNTL `14.1.1`

---

## 1. Execution Summary (Post-Fix Verification)

| Command | Scope | Result |
| :--- | :--- | :--- |
| `cd frontend && npm test -- --verbose` | All 10 module-wise Jest suites (`frontend/tests/`) | **10 suites, 29 tests passed** (`1.701s`) |
| `cd frontend && npx tsc --noEmit` | Strict TypeScript typecheck | **0 errors** |
| `cd frontend && npx expo lint` | ESLint (`eslint-config-expo`) | **0 errors, 0 warnings** |
| `cd frontend && CI=1 npx expo prebuild --clean` | Native project generation (`ios/`, `android/`) + CocoaPods | **Exited 0** (`Installed CocoaPods`) |
| `sips -g pixelWidth -g pixelHeight -g hasAlpha frontend/assets/*.png` | Dimensions & alpha channels across all 6 PNGs | Verified (below) |

### Asset Spec Verification (`sips`)
- `icon.png`: `1024x1024`, `hasAlpha: no`
- `splash-icon.png`: `1024x1024`, `hasAlpha: yes`
- `android-icon-foreground.png`: `512x512`, `hasAlpha: yes`
- `android-icon-background.png`: `512x512`, `hasAlpha: no`
- `android-icon-monochrome.png`: `432x432`, `hasAlpha: yes`
- `favicon.png`: `48x48`, `hasAlpha: yes`

> **Environment Scope Note:** Jest tests ran in `jest-expo` with mocked `expo-splash-screen`, `expo-secure-store`, `expo-web-browser`, `expo-linking`, `@expo/vector-icons`, `expo-router`, and `fetch`. Native launch & home-screen icon rendering on a physical iOS/Android device or Xcode Simulator was not launched in this headless session.

---

## 2. Test Coverage Breakdown (`tests/components/app-launch-overlay.test.tsx`)

- Hides native `SplashScreen` on `onLayout`, holds overlay (`pointerEvents="auto"`) while `isBootstrapping` is `true`, switches to `pointerEvents="none"` on exit start, and unmounts cleanly after fade-out.
- Honors OS **Reduce Motion** (`AccessibilityInfo.isReduceMotionEnabled`) without invoking `Animated.spring` or `Animated.loop`.
- Safely handles `AccessibilityInfo.isReduceMotionEnabled()` promise rejection and synchronous `SplashScreen.hideAsync()` throws on exit even before `onLayout`, plus fallback timer unmount when `Animated.timing` stalls.
- Renders `RootLayout` running `useAuthStore.bootstrap` + `AppLaunchOverlay`, verifies `IndexScreen` renders `index-loading` with no competing spinner, and restores `useAuthStore` state in `afterEach`.
