import { CssBaseline, ThemeProvider } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { QuizzesPage } from "./pages/QuizzesPage";
import { QuizTakePage } from "./pages/QuizTakePage";
import { ReviewQueuePage } from "./pages/ReviewQueuePage";
import { SubjectDetailPage } from "./pages/SubjectDetailPage";
import { SubjectsPage } from "./pages/SubjectsPage";
import { buildMd3Theme } from "./theme/md3Theme";

const THEME_STORAGE_KEY = "learning-mcp-theme-mode";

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
            <Route path="/review" element={<ReviewQueuePage />} />
            <Route path="/quizzes" element={<QuizzesPage />} />
            <Route path="/quizzes/:id" element={<QuizTakePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </ThemeProvider>
  );
}
