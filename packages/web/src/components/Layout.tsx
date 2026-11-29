import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import HistoryEduOutlinedIcon from "@mui/icons-material/HistoryEduOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import {
  AppBar,
  Box,
  Chip,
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
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { type ReactNode, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, type HealthResponse } from "../api/client";

const DRAWER_WIDTH = 248;

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  matchPrefix?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "学习总览", path: "/", icon: <DashboardOutlinedIcon /> },
  {
    label: "科目与图谱",
    path: "/subjects",
    icon: <AccountTreeOutlinedIcon />,
    matchPrefix: true,
  },
  {
    label: "遗忘与复习",
    path: "/review",
    icon: <HistoryEduOutlinedIcon />,
  },
  {
    label: "测验中心",
    path: "/quizzes",
    icon: <AssignmentOutlinedIcon />,
    matchPrefix: true,
  },
  {
    label: "学习者画像",
    path: "/profile",
    icon: <PersonOutlineIcon />,
  },
];

interface LayoutProps {
  mode: "light" | "dark";
  onToggleMode: () => void;
  children: ReactNode;
}

export function Layout({ mode, onToggleMode, children }: LayoutProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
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

  const drawerContent = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", p: 1.5 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          px: 1.5,
          py: 1.5,
          mb: 1,
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: theme.md3.primaryContainer,
            color: theme.md3.onPrimaryContainer,
          }}
        >
          <SchoolOutlinedIcon fontSize="small" />
        </Box>
        <Box>
          <Typography variant="subtitle1" sx={{ lineHeight: 1.2, fontWeight: 600 }}>
            Learning-MCP
          </Typography>
          <Typography variant="caption" color="text.secondary">
            知识图谱与 FSRS 看板
          </Typography>
        </Box>
      </Box>

      <List sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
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
                borderRadius: 999,
                px: 2,
                py: 1.1,
                color: selected
                  ? theme.md3.onSecondaryContainer
                  : theme.md3.onSurfaceVariant,
                bgcolor: selected ? theme.md3.secondaryContainer : "transparent",
                "&.Mui-selected": {
                  bgcolor: theme.md3.secondaryContainer,
                  color: theme.md3.onSecondaryContainer,
                  "&:hover": {
                    bgcolor: theme.md3.secondaryContainer,
                  },
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 36,
                  color: "inherit",
                }}
              >
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: "0.92rem",
                  fontWeight: selected ? 600 : 500,
                }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box
        sx={{
          p: 1.5,
          borderRadius: 3,
          bgcolor: theme.md3.surfaceContainer,
          border: `1px solid ${theme.md3.outlineVariant}`,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.75 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            MCP 服务状态
          </Typography>
          <Chip
            size="small"
            label={
              healthState === "online"
                ? "在线"
                : healthState === "loading"
                  ? "检测中"
                  : "离线"
            }
            sx={{
              height: 20,
              fontSize: "0.7rem",
              bgcolor:
                healthState === "online"
                  ? theme.md3.successContainer
                  : healthState === "loading"
                    ? theme.md3.neutralContainer
                    : theme.md3.errorContainer,
              color:
                healthState === "online"
                  ? theme.md3.onSuccessContainer
                  : healthState === "loading"
                    ? theme.md3.onNeutralContainer
                    : theme.md3.onErrorContainer,
            }}
          />
        </Box>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", fontFamily: '"JetBrains Mono", monospace', fontSize: "0.72rem" }}
        >
          活跃会话: {health ? health.active_mcp_sessions : "-"}
        </Typography>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: theme.md3.surface }}>
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{ "& .MuiDrawer-paper": { width: DRAWER_WIDTH } }}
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
                borderRight: `1px solid ${theme.md3.outlineVariant}`,
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <AppBar position="sticky">
          <Toolbar sx={{ justifyContent: "space-between", minHeight: 60 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {isMobile && (
                <IconButton
                  edge="start"
                  onClick={() => setMobileOpen(true)}
                  aria-label="打开导航"
                >
                  <MenuIcon />
                </IconButton>
              )}
              <Typography variant="subtitle1" fontWeight={600}>
                {NAV_ITEMS.find((i) => isSelected(i))?.label ?? "Learning-MCP"}
              </Typography>
            </Box>

            <Tooltip title={mode === "light" ? "切换到深色主题" : "切换到浅色主题"}>
              <IconButton onClick={onToggleMode} aria-label="切换主题">
                {mode === "light" ? <DarkModeOutlinedIcon /> : <LightModeOutlinedIcon />}
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            p: { xs: 2, sm: 3 },
            maxWidth: 1360,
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
