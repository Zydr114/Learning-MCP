import { Box, CssBaseline, ThemeProvider, Typography } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { SubjectDetailPage } from "./pages/SubjectDetailPage";
import { SubjectsPage } from "./pages/SubjectsPage";
import { buildMd3Theme } from "./theme/md3Theme";

const THEME_STORAGE_KEY = "learning-mcp-theme-mode";

function PlaceholderPage({ title }: { title: string }) {
  return (
    <Box sx={{ py: 6 }}>
      <Typography variant="h5" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        正在建设中...
      </Typography>
    </Box>
  );
}

export function App() {
  const [mode, setMode] = useState<"light" | "dark">(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  }, [mode]);

  const theme = useMemo(() => buildMd3Theme(mode), [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Layout
          mode={mode}
          onToggleMode={() => setMode((m) => (m === "light" ? "dark" : "light"))}
        >
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/subjects/:id" element={<SubjectDetailPage />} />
            <Route path="/review" element={<PlaceholderPage title="遗忘与复习队列" />} />
            <Route path="/quizzes" element={<PlaceholderPage title="测验中心" />} />
            <Route path="/quizzes/:id" element={<PlaceholderPage title="测验作答" />} />
            <Route path="/profile" element={<PlaceholderPage title="学习者画像" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </ThemeProvider>
  );
}
