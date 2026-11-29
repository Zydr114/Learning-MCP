export interface Md3ShapeTokens {
  none: number;
  extraSmall: string;
  small: string;
  medium: string;
  large: string;
  extraLarge: string;
  full: string;
}

export interface Md3ElevationTokens {
  level0: string;
  level1: string;
  level2: string;
  level3: string;
}

export interface Md3ColorSchemeTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  surface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  scrim: string;
  // Calm MD3 semantic tonal roles (zero neon, zero gradients)
  success: string;
  onSuccess: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  onWarning: string;
  warningContainer: string;
  onWarningContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  neutralContainer: string;
  onNeutralContainer: string;
  // MD3 shape & elevation scales
  shape: Md3ShapeTokens;
  elevation: Md3ElevationTokens;
}

export const MD3_SHAPE_TOKENS: Md3ShapeTokens = {
  none: 0,
  extraSmall: "4px",
  small: "8px",
  medium: "12px",
  large: "16px",
  extraLarge: "28px",
  full: "9999px",
};

const MD3_LIGHT_ELEVATION: Md3ElevationTokens = {
  level0: "none",
  level1: "0 1px 2px rgba(15, 23, 42, 0.08), 0 1px 3px 1px rgba(15, 23, 42, 0.05)",
  level2: "0 1px 2px rgba(15, 23, 42, 0.1), 0 2px 6px 2px rgba(15, 23, 42, 0.06)",
  level3: "0 4px 8px 3px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.12)",
};

const MD3_DARK_ELEVATION: Md3ElevationTokens = {
  level0: "none",
  level1: "0 1px 3px 1px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.45)",
  level2: "0 2px 6px 2px rgba(0, 0, 0, 0.4), 0 1px 2px rgba(0, 0, 0, 0.5)",
  level3: "0 4px 8px 3px rgba(0, 0, 0, 0.45), 0 1px 3px rgba(0, 0, 0, 0.55)",
};

export const MD3_LIGHT_TOKENS: Md3ColorSchemeTokens = {
  primary: "#365B8C",
  onPrimary: "#FFFFFF",
  primaryContainer: "#D6E3FF",
  onPrimaryContainer: "#001C3B",
  secondary: "#545F71",
  onSecondary: "#FFFFFF",
  secondaryContainer: "#D8E3F8",
  onSecondaryContainer: "#111C2B",
  tertiary: "#6B5677",
  onTertiary: "#FFFFFF",
  tertiaryContainer: "#F3D9FF",
  onTertiaryContainer: "#251431",
  surface: "#F8F9FD",
  surfaceDim: "#D8DAE0",
  surfaceBright: "#F8F9FD",
  surfaceContainerLowest: "#FFFFFF",
  surfaceContainerLow: "#F2F4F9",
  surfaceContainer: "#ECEFF5",
  surfaceContainerHigh: "#E6E9F0",
  surfaceContainerHighest: "#E0E3EB",
  onSurface: "#191C20",
  onSurfaceVariant: "#43474E",
  outline: "#74777F",
  outlineVariant: "#C4C6D0",
  inverseSurface: "#2E3036",
  inverseOnSurface: "#EFF0F7",
  inversePrimary: "#A8C7FA",
  scrim: "#000000",
  success: "#2B6A46",
  onSuccess: "#FFFFFF",
  successContainer: "#D1ECD9",
  onSuccessContainer: "#09371E",
  warning: "#855712",
  onWarning: "#FFFFFF",
  warningContainer: "#FCE2BC",
  onWarningContainer: "#342000",
  error: "#B3261E",
  onError: "#FFFFFF",
  errorContainer: "#F9DEDC",
  onErrorContainer: "#410E0B",
  neutralContainer: "#E4E7EE",
  onNeutralContainer: "#43474E",
  shape: MD3_SHAPE_TOKENS,
  elevation: MD3_LIGHT_ELEVATION,
};

export const MD3_DARK_TOKENS: Md3ColorSchemeTokens = {
  primary: "#A8C7FA",
  onPrimary: "#062E5C",
  primaryContainer: "#1B4373",
  onPrimaryContainer: "#D6E3FF",
  secondary: "#BCC7DC",
  onSecondary: "#263141",
  secondaryContainer: "#3C4758",
  onSecondaryContainer: "#D8E3F8",
  tertiary: "#D7BDE4",
  onTertiary: "#3B2847",
  tertiaryContainer: "#523E5E",
  onTertiaryContainer: "#F3D9FF",
  surface: "#111318",
  surfaceDim: "#111318",
  surfaceBright: "#37393E",
  surfaceContainerLowest: "#0C0E13",
  surfaceContainerLow: "#191C20",
  surfaceContainer: "#1D2025",
  surfaceContainerHigh: "#282A30",
  surfaceContainerHighest: "#33363C",
  onSurface: "#E2E2E9",
  onSurfaceVariant: "#C4C6D0",
  outline: "#8E9099",
  outlineVariant: "#43474E",
  inverseSurface: "#E2E2E9",
  inverseOnSurface: "#2E3036",
  inversePrimary: "#365B8C",
  scrim: "#000000",
  success: "#92D5AB",
  onSuccess: "#05391E",
  successContainer: "#185132",
  onSuccessContainer: "#D1ECD9",
  warning: "#F0BE78",
  onWarning: "#472B00",
  warningContainer: "#653F00",
  onWarningContainer: "#FCE2BC",
  error: "#F2B8B5",
  onError: "#601410",
  errorContainer: "#8C1D18",
  onErrorContainer: "#F9DEDC",
  neutralContainer: "#2C3037",
  onNeutralContainer: "#C4C6D0",
  shape: MD3_SHAPE_TOKENS,
  elevation: MD3_DARK_ELEVATION,
};

export function getMd3Tokens(mode: "light" | "dark"): Md3ColorSchemeTokens {
  return mode === "dark" ? MD3_DARK_TOKENS : MD3_LIGHT_TOKENS;
}
