import { createTheme, type Theme } from "@mui/material/styles";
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
      },
      warning: {
        main: t.warning,
      },
      error: {
        main: t.error,
      },
      background: {
        default: t.surface,
        paper: t.surfaceContainerLowest,
      },
      text: {
        primary: t.onSurface,
        secondary: t.onSurfaceVariant,
      },
      divider: t.outlineVariant,
    },
    shape: {
      borderRadius: 16,
    },
    typography: {
      fontFamily: [
        "Roboto",
        "-apple-system",
        "BlinkMacSystemFont",
        '"Noto Sans SC"',
        '"PingFang SC"',
        '"Microsoft YaHei"',
        "sans-serif",
      ].join(", "),
      h4: {
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      h5: {
        fontWeight: 600,
        letterSpacing: "-0.01em",
      },
      h6: {
        fontWeight: 600,
      },
      subtitle1: {
        fontWeight: 500,
      },
      button: {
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
          },
          "code, pre": {
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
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
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundColor: t.surfaceContainerLowest,
            border: `1px solid ${t.outlineVariant}`,
            borderRadius: 16,
            backgroundImage: "none",
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 999,
            paddingInline: 20,
            paddingBlock: 8,
          },
          containedPrimary: {
            backgroundColor: t.primary,
            color: t.onPrimary,
            "&:hover": {
              backgroundColor: t.primary,
              opacity: 0.92,
            },
          },
          outlined: {
            borderColor: t.outline,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 500,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: t.surfaceContainerLow,
            borderColor: t.outlineVariant,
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
            borderBottom: `1px solid ${t.outlineVariant}`,
            backgroundImage: "none",
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            backgroundColor: t.surfaceContainerLowest,
            "& fieldset": {
              borderColor: t.outlineVariant,
            },
            "&:hover fieldset": {
              borderColor: t.outline,
            },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
            minHeight: 44,
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            backgroundColor: t.surfaceContainerHighest,
          },
          bar: {
            borderRadius: 999,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
        },
      },
    },
  });
}
