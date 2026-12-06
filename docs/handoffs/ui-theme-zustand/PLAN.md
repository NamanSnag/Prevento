# Implementation Plan: `preva.` Auth UI, Design Theme & Zustand Global State

- **Feature / Milestone:** `ui-theme-zustand`
- **Status:** `Awaiting Approval` (Step 3 Gate)
- **Target Directory:** `frontend/` *(React Native + Expo SDK 58 + TypeScript)*
- **Inspiration Reference:** Uploaded `preva.` Login ("Welcome Back") & Sign-Up ("Create Your Account") mobile UI

---

## 1. Goal & Confirmed Decisions

Redesign the Health Track mobile **Login** and **Sign-Up** experience inspired by the botanical **`preva.`** design, establish a **uniform theme system** across every screen and component, and migrate global auth and profile state from React Context to **Zustand**.

### Confirmed Decisions
1. **Branding**: Use the **`preva.`** wordmark with leaf emblem and tagline **`"Prevent today. Live better."`** (keeping `scheme: "healthtrack"` in `app.json` so existing OAuth deep links continue working).
2. **Sign-Up Fields (No Unbacked Backend Changes)**:
   - `Full Name` -> `display_name` (`PATCH /api/v1/profiles/me`)
   - `Birth Year` -> `birth_year` (`PATCH /api/v1/profiles/me`)
   - `Email Address` -> `email` (`POST /api/v1/auth/register`)
   - `Password` -> `password` (`POST /api/v1/auth/register`, min 8 chars, visibility toggle)
   - `Preferred Units` -> `Metric (kg, ml)` vs `Imperial (lb, oz)` (`preferred_weight_unit`, `preferred_hydration_unit` via `PATCH /api/v1/profiles/me`)
   - Unbacked mockup items (`Timezone`, `Profile Photo`) and non-existent `"Continue with SSO"` enterprise button are omitted until their backend modules exist.
3. **Dependencies & Visuals**:
   - Install **`zustand`** and **`@expo/vector-icons`** only via `npx expo install`.
   - Render the Login hero and corner botanical accents using soft layered botanical shapes/colors (no extra photo asset generation).

### Out of Scope
- Modifying `backend/` code or adding new backend API endpoints.
- Adding unapproved tracker UIs or unbacked form fields.

---

## 2. Target Architecture (`frontend/src/`)

```text
frontend/src/
├── theme/
│   ├── tokens.ts                      # Uniform colors, spacing, radii, typography, shadows
│   └── index.ts
├── stores/
│   ├── auth-store.ts                  # Zustand useAuthStore (status, user, generation-guarded bootstrap, auth actions)
│   └── profile-store.ts               # Zustand useProfileStore (profile, loading, fetchProfile, updateProfile, clearProfile)
├── components/
│   ├── BrandHeader.tsx                # "preva." leaf wordmark (hero & compact variants) + tagline
│   ├── BotanicalBackdrop.tsx          # Subtle translucent corner botanical leaf motifs
│   ├── FormField.tsx                  # Icon-prefixed #F7F9F8 pill/soft-rect input + optional password toggle
│   ├── ErrorBanner.tsx                # Theme-aligned alert banner
│   └── DeleteAccountModal.tsx         # Theme-aligned soft-delete confirmation modal
├── features/
│   ├── auth/
│   │   ├── api.ts                     # Auth & user endpoints
│   │   ├── errors.ts                  # Shared formatAuthError
│   │   ├── google-oauth.ts            # Google OAuth + single-flight callback exchange
│   │   └── types.ts
│   └── profile/
│       ├── api.ts                     # GET/PATCH /api/v1/profiles/me
│       ├── validation.ts              # Bounds & format validation
│       └── types.ts
└── app/
    ├── _layout.tsx                    # Bootstraps useAuthStore once on mount
    ├── index.tsx                      # Reads useAuthStore(status) -> redirect
    ├── (auth)/
    │   ├── _layout.tsx                # Auth guard reading useAuthStore(status)
    │   ├── login.tsx                  # "Welcome Back" botanical hero + bottom card + Google & Email sign-in
    │   ├── register.tsx               # "Create Your Account" + icon fields + unit selector + emerald pill CTA
    │   └── auth/google/callback.tsx   # Single-use deep-link callback handler via useAuthStore
    └── (protected)/
        ├── _layout.tsx                # Theme-styled Tabs (Dashboard, Profile) guarded by useAuthStore
        ├── dashboard.tsx              # Theme-uniform dashboard reading useAuthStore & useProfileStore
        └── profile.tsx                # Theme-uniform profile editor reading useAuthStore & useProfileStore
```

*(Note: `src/features/auth/auth-context.tsx` will be removed after migrating all callers and tests to `useAuthStore`.)*

---

## 3. Uniform Design Tokens (`src/theme/tokens.ts`)

| Token | Value | Usage |
| :--- | :--- | :--- |
| `brandPrimary` | `#149A57` | Primary emerald pill CTAs, active tabs/chips, focused borders, links |
| `brandPrimaryPressed` | `#0F7E46` | Pressed state for primary CTAs |
| `brandDeep` | `#0E3A26` | `preva.` wordmark & primary botanical icon tone |
| `brandMint` | `#E8F6EE` | Soft badges, subtle highlight pills |
| `brandSage` | `#DCEFE4` | Login hero soft backdrop & botanical leaf accents |
| `background` | `#F6FAF7` | App screen canvas |
| `surface` | `#FFFFFF` | Cards, bottom sheet, modals |
| `surfaceField` | `#F7F9F8` | Rounded input surfaces |
| `border` | `#E2EAE5` | Input, card, and social button borders |
| `textPrimary` | `#111C17` | Headings and input text |
| `textSecondary` | `#5F6B66` | Subtitles, labels, helper copy |
| `danger` / `dangerSoft` | `#DC2626` / `#FEF2F2` | Error banners & Delete Account actions |

---

## 4. Zustand State & Security Continuity

1. **Preserve all existing Step 7 security guarantees** inside `useAuthStore`:
   - `authGeneration` counter prevents stale `bootstrap()` completions from overwriting newer `establishSession` logins.
   - Transient offline (`0`) and timeout (`408`) errors in `bootstrap()` **preserve** the `expo-secure-store` `refresh_token`.
   - `setOnSessionExpired` resets both `useAuthStore` and `useProfileStore` atomically on unrecoverable `401` or account-deleted `403`.
   - `signOutAllDevices()` awaits `POST /api/v1/auth/logout-all` before clearing local tokens.
2. **Registration + Initial Profile Sync (`signUpWithPassword`)**:
   - Calls `POST /api/v1/auth/register` -> persists tokens -> fetches user -> applies initial profile fields (`display_name`, `birth_year`, `preferred_weight_unit`, `preferred_hydration_unit`) via `useProfileStore.getState().updateProfile(...)` when provided.
   - If the profile PATCH fails after registration succeeds, the account remains authenticated and surfaces a clear message on Dashboard/Profile rather than losing the new session.

---

## 5. Ordered Implementation Tasks (After Step 3 Approval)

1. **Dependencies & Theme**: Install `zustand` and `@expo/vector-icons` via `npx expo install`; create `src/theme/tokens.ts` and `src/theme/index.ts`; update `app.json` branding (`Preva` / `preva.`).
2. **Zustand Stores**: Implement `src/stores/auth-store.ts` and `src/stores/profile-store.ts`; wire `src/app/_layout.tsx`, `index.tsx`, `(auth)/_layout.tsx`, `(protected)/_layout.tsx`, and remove `auth-context.tsx`.
3. **Reusable UI & Botanical Components**: Implement `BrandHeader.tsx`, `BotanicalBackdrop.tsx`, upgraded `FormField.tsx`, `ErrorBanner.tsx`, and `DeleteAccountModal.tsx`.
4. **Refactored Screens**:
   - Build the `preva.` **"Welcome Back"** Login screen (`(auth)/login.tsx`) with Google + expandable Email/Password sign-in.
   - Build the `preva.` **"Create Your Account"** Sign-Up screen (`(auth)/register.tsx`) with Full Name, Birth Year, Email, Password, and Metric/Imperial unit selector.
   - Update `callback.tsx`, `dashboard.tsx`, and `profile.tsx` to use theme tokens + Zustand stores uniformly.
5. **Module-Wise Testing (Step 5)**:
   - Add `tests/stores/auth-store.test.ts` and `tests/stores/profile-store.test.ts`.
   - Update `tests/setup.ts` (`@expo/vector-icons` mock) and all `tests/features/auth/*` and `tests/features/profile/*` tests.
   - Run `npm test`, `npx tsc --noEmit`, and `npx expo lint`; save `docs/handoffs/ui-theme-zustand/TEST_REPORT.md`.
6. **Review (Step 6) + Fixes (Step 7) + Docs (Step 8)**: Reviewer audits (`REVIEW.md`), resolve findings, update `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, and `docs/handoffs/ui-theme-zustand/README.md`, then request Step 9 approval.

---

> **Approval Required (Step 3):** Please confirm if you approve [PLAN.md](file:///Users/apple/Desktop/trackers/docs/handoffs/ui-theme-zustand/PLAN.md) so I can begin **Step 4 (Implementation)**.
