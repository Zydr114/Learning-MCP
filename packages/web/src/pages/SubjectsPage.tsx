import {
  MASTERY_META,
  type SubjectStatus,
  type SubjectSummary,
} from "@learning-mcp/shared";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  InputAdornment,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { SubjectStatusChip } from "../components/MasteryChip";

const STATUS_FILTERS: Array<{ value: SubjectStatus | "all"; label: string }> = [
  { value: "all", label: "全部" },
  { value: "active", label: "学习中" },
  { value: "completed", label: "已完结" },
  { value: "archived", label: "已归档" },
];

export function SubjectsPage() {
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<SubjectStatus | "all">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .listSubjects()
      .then(setSubjects)
      .catch((err) => setError(err instanceof Error ? err.message : "加载科目失败"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subjects.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [subjects, statusFilter, query]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">科目与知识图谱</Typography>
        <Typography variant="body2" color="text.secondary">
          点击任意科目查看完整的 DAG 学习路径、节点知识点与 FSRS 留存状态
        </Typography>
      </Box>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        alignItems={{ sm: "center" }}
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <Chip
                key={f.value}
                label={f.label}
                clickable
                onClick={() => setStatusFilter(f.value)}
                sx={{
                  bgcolor: active ? md3.secondaryContainer : md3.surfaceContainerLow,
                  color: active ? md3.onSecondaryContainer : md3.onSurfaceVariant,
                  border: `1px solid ${active ? md3.primary : md3.outlineVariant}`,
                }}
              />
            );
          })}
        </Stack>

        <TextField
          size="small"
          placeholder="搜索科目名称、分类或标签..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ width: { xs: "100%", sm: 280 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {filtered.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: "center" }}>
            <Typography variant="body1" color="text.secondary">
              没有匹配的科目记录。
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((s) => {
            const pct =
              s.total_nodes > 0 ? Math.round((s.completed_nodes / s.total_nodes) * 100) : 0;
            return (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={s.id}>
                <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                  <CardActionArea
                    onClick={() => navigate(`/subjects/${s.id}`)}
                    sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch" }}
                  >
                    <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 1.25 }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                        <Typography variant="h6" sx={{ fontSize: "1.05rem" }}>
                          {s.title}
                        </Typography>
                        <SubjectStatusChip status={s.status} />
                      </Box>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          minHeight: 40,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {s.description || "暂无简介"}
                      </Typography>

                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                        <Chip size="small" variant="outlined" label={s.category} />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`门槛 ≥ ${MASTERY_META[s.mastery_threshold].label}`}
                        />
                        {s.due_review_count > 0 && (
                          <Chip
                            size="small"
                            label={`待复习 ${s.due_review_count}`}
                            sx={{
                              bgcolor:
                                s.critical_review_count > 0
                                  ? md3.errorContainer
                                  : md3.warningContainer,
                              color:
                                s.critical_review_count > 0
                                  ? md3.onErrorContainer
                                  : md3.onWarningContainer,
                            }}
                          />
                        )}
                      </Stack>

                      <Box sx={{ mt: "auto", pt: 1 }}>
                        <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            DAG 节点 {s.completed_nodes}/{s.total_nodes} · 知识点{" "}
                            {s.total_knowledge_points}
                          </Typography>
                          <Typography
                            variant="caption"
                            fontWeight={600}
                            sx={{ fontFamily: '"JetBrains Mono", monospace' }}
                          >
                            {pct}%
                          </Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={pct} sx={{ height: 6 }} />
                      </Box>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Stack>
  );
}
