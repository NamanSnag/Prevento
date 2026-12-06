/**
 * Uniform design tokens for the "preva." (Health Track) mobile application.
 * Palette inspired by clean botanical wellness design.
 */

export const colors = {
  brandPrimary: "#149A57",
  brandPrimaryPressed: "#0F7E46",
  brandDeep: "#0E3A26",
  brandMint: "#E8F6EE",
  brandSage: "#DCEFE4",
  brandLeafSoft: "#9ED9B6",

  background: "#F6FAF7",
  surface: "#FFFFFF",
  surfaceField: "#F7F9F8",
  surfaceDisabled: "#EEF3F0",

  border: "#E2EAE5",
  borderStrong: "#CBD8D0",
  borderFocused: "#149A57",

  textPrimary: "#111C17",
  textSecondary: "#5F6B66",
  textMuted: "#84918B",
  textOnBrand: "#FFFFFF",

  danger: "#DC2626",
  dangerText: "#991B1B",
  dangerSoft: "#FEF2F2",
  dangerBorder: "#FCA5A5",

  success: "#059669",
  successText: "#065F46",
  successSoft: "#ECFDF5",
  successBorder: "#6EE7B7",

  overlay: "rgba(17, 28, 23, 0.52)",
  googleBlue: "#4285F4",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  sheet: 28,
  pill: 999,
} as const;

export const typography = {
  brandHero: {
    fontSize: 36,
    fontWeight: "800" as const,
    letterSpacing: -0.8,
  },
  brandCompact: {
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 26,
    fontWeight: "800" as const,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  section: {
    fontSize: 17,
    fontWeight: "700" as const,
    lineHeight: 22,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "400" as const,
    lineHeight: 22,
  },
  body: {
    fontSize: 15,
    fontWeight: "500" as const,
    lineHeight: 21,
  },
  label: {
    fontSize: 13,
    fontWeight: "600" as const,
    lineHeight: 18,
  },
  button: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: "500" as const,
    lineHeight: 17,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: "#0E3A26",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  sheet: {
    shadowColor: "#0E3A26",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 6,
  },
  cta: {
    shadowColor: "#149A57",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;
