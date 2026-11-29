import AccountTreeIcon from "@mui/icons-material/AccountTree";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import HistoryEduIcon from "@mui/icons-material/HistoryEdu";
import HistoryEduOutlinedIcon from "@mui/icons-material/HistoryEduOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import PersonIcon from "@mui/icons-material/Person";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useScrollTrigger,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { type ReactNode, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, type HealthResponse } from "../api/client";

const DRAWER_WIDTH = 256;

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  activeIcon: ReactNode;
  matchPrefix?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "学习总览",
    path: "/",
    icon: <DashboardOutlinedIcon fontSize="small" />,
    activeIcon: <DashboardIcon fontSize="small" />,
  },
  {
    label: "科目与图谱",
    path: "/subjects",
    icon: <AccountTreeOutlinedIcon fontSize="small" />,
    activeIcon: <AccountTreeIcon fontSize="small" />,
    matchPrefix: true,
  },
  {
    label: "遗忘与复习",
    path: "/review",
    icon: <HistoryEduOutlinedIcon fontSize="small" />,
    activeIcon: <HistoryEduIcon fontSize="small" />,
  },
  {
    label: "测验中心",
    path: "/quizzes",
    icon: <AssignmentOutlinedIcon fontSize="small" />,
    activeIcon: <AssignmentIcon fontSize="small" />,
    matchPrefix: true,
  },
  {
    label: "学习者画像",
    path: "/profile",
    icon: <PersonOutlineIcon fontSize="small" />,
    activeIcon: <PersonIcon fontSize="small" />,
  },
];

interface LayoutProps {
  mode: "light" | "dark";
  onToggleMode: () => void;
  children: ReactNode;
}

export function Layout({ mode, onToggleMode, children }: LayoutProps) {
  const theme = useTheme();
  const { md3 } = theme;
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 12 });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<"loading" | "online" | "offline">("loading");
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const poll = () => {
      api
        .getHealth()
        .then((res) => {
          if (active) {
            setHealth(res);
            setHealthState("online");
          }
        })
        .catch(() => {
          if (active) {
            setHealth(null);
            setHealthState("offline");
          }
        });
    };
    poll();
    const timer = window.setInterval(poll, 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const isSelected = (item: NavItem) => {
    if (item.matchPrefix) {
      return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
    }
    return location.pathname === item.path;
  };

  const activeNav = NAV_ITEMS.find((i) => isSelected(i));

  const statusDotColor =
    healthState === "online"
      ? md3.success
      : healthState === "loading"
        ? md3.outline
        : md3.error;

  const statusLabel =
    healthState === "online"
      ? "MCP 在线"
      : healthState === "loading"
        ? "连接检测中"
        : "MCP 离线";

  const drawerContent = (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        px: 1.5,
        py: 2,
      }}
    >
      {/* Brand Lockup */}
      <Box
        onClick={() => {
          navigate("/");
          setMobileOpen(false);
        }}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 1.5,
          py: 1,
          mb: 2,
          borderRadius: md3.shape.medium,
          cursor: "pointer",
          "&:hover": {
            bgcolor: alpha(md3.onSurface, 0.04),
          },
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: md3.shape.medium,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: md3.primaryContainer,
            color: md3.onPrimaryContainer,
            flexShrink: 0,
          }}
        >
          <SchoolRoundedIcon fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="subtitle1"
            sx={{ lineHeight: 1.2, fontWeight: 700, letterSpacing: "-0.01em" }}
          >
            Learning-MCP
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
            知识图谱与 FSRS
          </Typography>
        </Box>
      </Box>

      {/* MD3 Navigation Drawer Destinations */}
      <List
        disablePadding
        sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 0.5 }}
      >
        {NAV_ITEMS.map((item) => {
          const selected = isSelected(item);
          return (
            <ListItemButton
              key={item.path}
              selected={selected}
              onClick={() => {
                navigate(item.path);
                setMobileOpen(false);
              }}
              sx={{
                flexGrow: 0,
                minHeight: 48,
                borderRadius: md3.shape.full,
                px: 2,
                py: 1,
                color: selected ? md3.onSecondaryContainer : md3.onSurfaceVariant,
                bgcolor: selected ? md3.secondaryContainer : "transparent",
                transition: "background-color 160ms cubic-bezier(0.2, 0, 0, 1)",
                "&:hover": {
                  bgcolor: selected
                    ? md3.secondaryContainer
                    : alpha(md3.onSurface, 0.06),
                },
                "&.Mui-selected": {
                  bgcolor: md3.secondaryContainer,
                  color: md3.onSecondaryContainer,
                  "&:hover": {
                    bgcolor: md3.secondaryContainer,
                    backgroundImage: `linear-gradient(${alpha(md3.onSecondaryContainer, 0.06)}, ${alpha(md3.onSecondaryContainer, 0.06)})`,
                  },
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 34,
                  color: "inherit",
                }}
              >
                {selected ? item.activeIcon : item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: "0.875rem",
                  fontWeight: selected ? 600 : 500,
                  letterSpacing: "0.007em",
                }}
              />
            </ListItemButton>
          );
        })}
      </List>

      {/* Compact Service Status Pill */}
      <Box
        sx={{
          mt: 2,
          px: 1.75,
          py: 1.25,
          borderRadius: md3.shape.medium,
          bgcolor: md3.surfaceContainer,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              bgcolor: statusDotColor,
              flexShrink: 0,
            }}
          />
          <Typography variant="caption" fontWeight={600} color="text.primary" noWrap>
            {statusLabel}
          </Typography>
        </Box>
        <Tooltip title="当前活跃 MCP 会话数">
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              fontFamily: '"JetBrains Mono", monospace',
              fontVariantNumeric: "tabular-nums",
              fontSize: "0.72rem",
              px: 0.75,
              py: 0.2,
              borderRadius: md3.shape.extraSmall,
              bgcolor: md3.surfaceContainerHigh,
            }}
          >
            {health ? `${health.active_mcp_sessions} 会话` : "—"}
          </Typography>
        </Tooltip>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: md3.surface }}>
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                borderRadius: `0 ${md3.shape.extraLarge} ${md3.shape.extraLarge} 0`,
                boxShadow: md3.elevation.level3,
              },
            }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            open
            sx={{
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
                borderRight: "none",
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* MD3 Top App Bar: flat on top, subtle surfaceContainer tonal transition on scroll */}
        <AppBar
          position="sticky"
          sx={{
            bgcolor: scrolled ? md3.surfaceContainer : md3.surface,
            transition: "background-color 200ms cubic-bezier(0.2, 0, 0, 1)",
          }}
        >
          <Toolbar
            sx={{
              justifyContent: "space-between",
              minHeight: { xs: 56, md: 56 },
              px: { xs: 1.5, sm: 3, md: 4 },
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {isMobile ? (
                <>
                  <IconButton
                    edge="start"
                    onClick={() => setMobileOpen(true)}
                    aria-label="打开导航"
                  >
                    <MenuIcon />
                  </IconButton>
                  <Typography variant="subtitle1" fontWeight={600}>
                    {activeNav?.label ?? "Learning-MCP"}
                  </Typography>
                </>
              ) : (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 500, letterSpacing: "0.03em" }}
                >
                  {activeNav?.label ?? "Learning-MCP"}
                </Typography>
              )}
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <Tooltip title={mode === "light" ? "切换到深色主题" : "切换到浅色主题"}>
                <IconButton
                  onClick={onToggleMode}
                  aria-label="切换主题"
                  sx={{
                    bgcolor: md3.surfaceContainerLow,
                    "&:hover": {
                      bgcolor: md3.surfaceContainerHigh,
                    },
                  }}
                >
                  {mode === "light" ? (
                    <DarkModeOutlinedIcon fontSize="small" />
                  ) : (
                    <LightModeOutlinedIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
            </Box>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            px: { xs: 2, sm: 3, md: 4 },
            pt: { xs: 1.5, sm: 2 },
            pb: { xs: 4, sm: 5 },
            maxWidth: 1240,
            width: "100%",
            mx: "auto",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
