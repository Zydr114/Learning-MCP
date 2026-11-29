import { alpha, createTheme, type Theme } from "@mui/material/styles";
import { getMd3Tokens, type Md3ColorSchemeTokens } from "./md3Tokens";

declare module "@mui/material/styles" {
  interface Theme {
    md3: Md3ColorSchemeTokens;
  }
  interface ThemeOptions {
    md3?: Md3ColorSchemeTokens;
  }
}

export function buildMd3Theme(mode: "light" | "dark"): Theme {
  const t = getMd3Tokens(mode);

  return createTheme({
    md3: t,
    palette: {
      mode,
      primary: {
        main: t.primary,
        contrastText: t.onPrimary,
      },
      secondary: {
        main: t.secondary,
        contrastText: t.onSecondary,
      },
      success: {
        main: t.success,
        contrastText: t.onSuccess,
      },
      warning: {
        main: t.warning,
        contrastText: t.onWarning,
      },
      error: {
        main: t.error,
        contrastText: t.onError,
      },
      background: {
        default: t.surface,
        paper: t.surfaceContainerLow,
      },
      text: {
        primary: t.onSurface,
        secondary: t.onSurfaceVariant,
      },
      divider: t.outlineVariant,
      action: {
        hover: alpha(t.onSurface, 0.08),
        selected: alpha(t.primary, 0.12),
        focus: alpha(t.onSurface, 0.1),
      },
    },
    // Keep MUI's standard 4px base unit so sx={{ borderRadius: 2/3/4 }} maps cleanly to 8px/12px/16px
    shape: {
      borderRadius: 4,
    },
    typography: {
      fontFamily: [
        "Roboto",
        '"Noto Sans SC"',
        '"PingFang SC"',
        '"Microsoft YaHei"',
        "-apple-system",
        "BlinkMacSystemFont",
        "sans-serif",
      ].join(", "),
      // MD3 Headline Medium
      h4: {
        fontSize: "1.75rem",
        lineHeight: 1.28,
        fontWeight: 600,
        letterSpacing: "-0.01em",
      },
      // MD3 Headline Small
      h5: {
        fontSize: "1.5rem",
        lineHeight: 1.32,
        fontWeight: 600,
        letterSpacing: "-0.008em",
      },
      // MD3 Title Large
      h6: {
        fontSize: "1.25rem",
        lineHeight: 1.35,
        fontWeight: 500,
        letterSpacing: 0,
      },
      // MD3 Title Medium
      subtitle1: {
        fontSize: "1rem",
        lineHeight: 1.45,
        fontWeight: 600,
        letterSpacing: "0.009em",
      },
      // MD3 Title Small
      subtitle2: {
        fontSize: "0.875rem",
        lineHeight: 1.43,
        fontWeight: 600,
        letterSpacing: "0.007em",
      },
      // MD3 Body Large
      body1: {
        fontSize: "0.95rem",
        lineHeight: 1.55,
      },
      // MD3 Body Medium
      body2: {
        fontSize: "0.875rem",
        lineHeight: 1.5,
      },
      // MD3 Label Medium / Body Small
      caption: {
        fontSize: "0.75rem",
        lineHeight: 1.4,
        letterSpacing: "0.02em",
      },
      // MD3 Label Large
      button: {
        fontSize: "0.875rem",
        lineHeight: 1.43,
        letterSpacing: "0.007em",
        textTransform: "none",
        fontWeight: 500,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.surface,
            color: t.onSurface,
            margin: 0,
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
          },
          "code, pre": {
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
          },
          "::-webkit-scrollbar": {
            width: 8,
            height: 8,
          },
          "::-webkit-scrollbar-track": {
            background: "transparent",
          },
          "::-webkit-scrollbar-thumb": {
            background: alpha(t.outline, 0.35),
            borderRadius: 9999,
          },
          "::-webkit-scrollbar-thumb:hover": {
            background: alpha(t.outline, 0.55),
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
        },
      },
      // MD3 Filled Card by default (surfaceContainerLow, borderless, 16px large radius)
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundColor: t.surfaceContainerLow,
            borderRadius: t.shape.large,
            backgroundImage: "none",
            border: "none",
            transition: "background-color 180ms cubic-bezier(0.2, 0, 0, 1), box-shadow 180ms cubic-bezier(0.2, 0, 0, 1)",
          },
        },
      },
      MuiCardContent: {
        styleOverrides: {
          root: {
            padding: 20,
            "&:last-child": {
              paddingBottom: 20,
            },
          },
        },
      },
      MuiCardActionArea: {
        styleOverrides: {
          root: {
            borderRadius: "inherit",
            "&:hover .MuiCardActionArea-focusHighlight": {
              opacity: 0.06,
            },
          },
          focusHighlight: {
            backgroundColor: t.onSurface,
          },
        },
      },
      // MD3 Full-pill Buttons with authentic state layers
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: t.shape.full,
            paddingInline: 20,
            minHeight: 40,
            transition: "background-color 150ms cubic-bezier(0.2, 0, 0, 1), box-shadow 150ms cubic-bezier(0.2, 0, 0, 1)",
          },
          sizeSmall: {
            minHeight: 32,
            paddingInline: 14,
            fontSize: "0.8125rem",
          },
          sizeLarge: {
            minHeight: 44,
            paddingInline: 24,
          },
          containedPrimary: {
            backgroundColor: t.primary,
            color: t.onPrimary,
            "&:hover": {
              backgroundColor: t.primary,
              boxShadow: t.elevation.level1,
              backgroundImage: `linear-gradient(${alpha(t.onPrimary, 0.08)}, ${alpha(t.onPrimary, 0.08)})`,
            },
          },
          containedSecondary: {
            backgroundColor: t.secondaryContainer,
            color: t.onSecondaryContainer,
            "&:hover": {
              backgroundColor: t.secondaryContainer,
              boxShadow: t.elevation.level1,
              backgroundImage: `linear-gradient(${alpha(t.onSecondaryContainer, 0.08)}, ${alpha(t.onSecondaryContainer, 0.08)})`,
            },
          },
          outlined: {
            borderColor: t.outline,
            color: t.primary,
            "&:hover": {
              borderColor: t.primary,
              backgroundColor: alpha(t.primary, 0.08),
            },
          },
          text: {
            color: t.primary,
            "&:hover": {
              backgroundColor: alpha(t.primary, 0.08),
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.full,
            color: t.onSurfaceVariant,
            "&:hover": {
              backgroundColor: alpha(t.onSurface, 0.08),
            },
          },
        },
      },
      // MD3 Chip (small 8px corner radius)
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.small,
            fontWeight: 500,
            height: 28,
            fontSize: "0.78rem",
          },
          sizeSmall: {
            height: 24,
            fontSize: "0.74rem",
          },
          outlined: {
            borderColor: t.outlineVariant,
            color: t.onSurfaceVariant,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: t.surfaceContainerLow,
            borderColor: "transparent",
            backgroundImage: "none",
          },
        },
      },
      MuiAppBar: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundColor: t.surface,
            color: t.onSurface,
            backgroundImage: "none",
          },
        },
      },
      // MD3 Outlined TextField (small/medium 8px-12px corners, crisp focus ring)
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.medium,
            backgroundColor: t.surfaceContainerLowest,
            "& fieldset": {
              borderColor: t.outlineVariant,
              transition: "border-color 150ms ease",
            },
            "&:hover fieldset": {
              borderColor: t.onSurface,
            },
            "&.Mui-focused fieldset": {
              borderColor: t.primary,
              borderWidth: 2,
            },
          },
        },
      },
      MuiSelect: {
        styleOverrides: {
          select: {
            borderRadius: t.shape.medium,
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: t.surfaceContainer,
            borderRadius: t.shape.medium,
            boxShadow: t.elevation.level2,
            marginTop: 4,
          },
        },
      },
      // MD3 Primary Tabs
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 44,
          },
          indicator: {
            height: 3,
            borderRadius: "3px 3px 0 0",
            backgroundColor: t.primary,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
            fontSize: "0.875rem",
            minHeight: 44,
            paddingInline: 16,
            color: t.onSurfaceVariant,
            borderRadius: `${t.shape.small} ${t.shape.small} 0 0`,
            "&.Mui-selected": {
              color: t.primary,
              fontWeight: 600,
            },
            "&:hover": {
              backgroundColor: alpha(t.onSurface, 0.05),
            },
          },
        },
      },
      // MD3 Segmented Button style for ToggleButtonGroup
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.full,
            border: `1px solid ${t.outline}`,
            overflow: "hidden",
            backgroundColor: "transparent",
          },
          grouped: {
            border: "none",
            borderRadius: 0,
            margin: 0,
            "&:not(:last-of-type)": {
              borderRight: `1px solid ${t.outline}`,
            },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
            fontSize: "0.8125rem",
            color: t.onSurface,
            paddingBlock: 6,
            paddingInline: 14,
            "&:hover": {
              backgroundColor: alpha(t.onSurface, 0.08),
            },
            "&.Mui-selected": {
              backgroundColor: t.secondaryContainer,
              color: t.onSecondaryContainer,
              fontWeight: 600,
              "&:hover": {
                backgroundColor: t.secondaryContainer,
                backgroundImage: `linear-gradient(${alpha(t.onSecondaryContainer, 0.08)}, ${alpha(t.onSecondaryContainer, 0.08)})`,
              },
            },
          },
        },
      },
      // MD3 Switch (52x32 track, 16px -> 24px thumb)
      MuiSwitch: {
        styleOverrides: {
          root: {
            width: 52,
            height: 32,
            padding: 0,
            marginRight: 8,
            "& .MuiSwitch-switchBase": {
              padding: 0,
              margin: 8,
              transitionDuration: "180ms",
              "&.Mui-checked": {
                transform: "translateX(20px)",
                margin: 4,
                color: t.onPrimary,
                "& .MuiSwitch-thumb": {
                  width: 24,
                  height: 24,
                  backgroundColor: t.onPrimary,
                },
                "& + .MuiSwitch-track": {
                  backgroundColor: t.primary,
                  borderColor: t.primary,
                  opacity: 1,
                },
              },
            },
            "& .MuiSwitch-thumb": {
              boxSizing: "border-box",
              width: 16,
              height: 16,
              boxShadow: "none",
              backgroundColor: t.outline,
              transition: "width 150ms ease, height 150ms ease, background-color 150ms ease",
            },
            "& .MuiSwitch-track": {
              borderRadius: 9999,
              backgroundColor: t.surfaceContainerHighest,
              border: `2px solid ${t.outline}`,
              opacity: 1,
              boxSizing: "border-box",
              transition: "background-color 180ms ease, border-color 180ms ease",
            },
          },
        },
      },
      // MD3 Linear Progress Indicator
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.full,
            backgroundColor: t.surfaceContainerHighest,
            height: 6,
          },
          bar: {
            borderRadius: t.shape.full,
          },
        },
      },
      // MD3 Dialog (extraLarge 28px corners, surfaceContainerHigh)
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: t.shape.extraLarge,
            backgroundColor: t.surfaceContainerHigh,
            boxShadow: t.elevation.level3,
          },
        },
      },
      // MD3 Snackbar (inverseSurface)
      MuiSnackbarContent: {
        styleOverrides: {
          root: {
            backgroundColor: t.inverseSurface,
            color: t.inverseOnSurface,
            borderRadius: t.shape.small,
            boxShadow: t.elevation.level3,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: t.shape.medium,
            alignItems: "center",
          },
          standardError: {
            backgroundColor: t.errorContainer,
            color: t.onErrorContainer,
            "& .MuiAlert-icon": { color: t.onErrorContainer },
          },
          standardWarning: {
            backgroundColor: t.warningContainer,
            color: t.onWarningContainer,
            "& .MuiAlert-icon": { color: t.onWarningContainer },
          },
          standardInfo: {
            backgroundColor: t.primaryContainer,
            color: t.onPrimaryContainer,
            "& .MuiAlert-icon": { color: t.onPrimaryContainer },
          },
          standardSuccess: {
            backgroundColor: t.successContainer,
            color: t.onSuccessContainer,
            "& .MuiAlert-icon": { color: t.onSuccessContainer },
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: t.outlineVariant,
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: t.inverseSurface,
            color: t.inverseOnSurface,
            borderRadius: t.shape.extraSmall,
            fontSize: "0.75rem",
          },
        },
      },
    },
  });
}
