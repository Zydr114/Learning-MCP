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
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  // Calm semantic tonal containers (zero neon, zero gradients)
  success: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  warningContainer: string;
  onWarningContainer: string;
  error: string;
  errorContainer: string;
  onErrorContainer: string;
  neutralContainer: string;
  onNeutralContainer: string;
}

export const MD3_LIGHT_TOKENS: Md3ColorSchemeTokens = {
  primary: "#3D5A80",
  onPrimary: "#FFFFFF",
  primaryContainer: "#D6E3F8",
  onPrimaryContainer: "#152B47",
  secondary: "#526070",
  onSecondary: "#FFFFFF",
  secondaryContainer: "#D6E3F2",
  onSecondaryContainer: "#131F2C",
  tertiary: "#5D5776",
  onTertiary: "#FFFFFF",
  tertiaryContainer: "#E4DFFD",
  onTertiaryContainer: "#1B1630",
  surface: "#F7F9FC",
  surfaceDim: "#E6EAF0",
  surfaceContainerLowest: "#FFFFFF",
  surfaceContainerLow: "#F1F4F9",
  surfaceContainer: "#EBF0F7",
  surfaceContainerHigh: "#E3E9F2",
  surfaceContainerHighest: "#DCE3EE",
  onSurface: "#191C20",
  onSurfaceVariant: "#454B54",
  outline: "#747B85",
  outlineVariant: "#C6CDD8",
  success: "#2F6846",
  successContainer: "#D4EADC",
  onSuccessContainer: "#113620",
  warning: "#875A1A",
  warningContainer: "#F5E2C4",
  onWarningContainer: "#3D2605",
  error: "#9A3C38",
  errorContainer: "#F5DBD8",
  onErrorContainer: "#411110",
  neutralContainer: "#E4E8EE",
  onNeutralContainer: "#414750",
};

export const MD3_DARK_TOKENS: Md3ColorSchemeTokens = {
  primary: "#A8C7FA",
  onPrimary: "#0D2C54",
  primaryContainer: "#25436B",
  onPrimaryContainer: "#D6E3F8",
  secondary: "#BBC7D8",
  onSecondary: "#253140",
  secondaryContainer: "#3B4858",
  onSecondaryContainer: "#D6E3F2",
  tertiary: "#C8C1E3",
  onTertiary: "#2F2A46",
  tertiaryContainer: "#46405D",
  onTertiaryContainer: "#E4DFFD",
  surface: "#111418",
  surfaceDim: "#0D1014",
  surfaceContainerLowest: "#0C0F13",
  surfaceContainerLow: "#181C21",
  surfaceContainer: "#1E2229",
  surfaceContainerHigh: "#262B33",
  surfaceContainerHighest: "#303640",
  onSurface: "#E2E6EC",
  onSurfaceVariant: "#C1C7D0",
  outline: "#8C939E",
  outlineVariant: "#3D4450",
  success: "#95D1AC",
  successContainer: "#1D4A30",
  onSuccessContainer: "#D4EADC",
  warning: "#E6BF82",
  warningContainer: "#54380C",
  onWarningContainer: "#F5E2C4",
  error: "#E8A29C",
  errorContainer: "#5F211E",
  onErrorContainer: "#F5DBD8",
  neutralContainer: "#2B3038",
  onNeutralContainer: "#C1C7D0",
};

export function getMd3Tokens(mode: "light" | "dark"): Md3ColorSchemeTokens {
  return mode === "dark" ? MD3_DARK_TOKENS : MD3_LIGHT_TOKENS;
}
