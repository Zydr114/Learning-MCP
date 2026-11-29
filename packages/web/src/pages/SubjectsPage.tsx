import {
  MASTERY_META,
  type SubjectStatus,
  type SubjectSummary,
} from "@learning-mcp/shared";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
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
import { Md3FilterChip, SubjectStatusChip } from "../components/MasteryChip";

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

  const counts = useMemo(() => {
    const c = { all: subjects.length, active: 0, completed: 0, archived: 0 };
    for (const s of subjects) {
      c[s.status] += 1;
    }
    return c;
  }, [subjects]);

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
      <Box sx={{ display: "flex", justifyContent: "center", py: 12 }}>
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
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          科目与知识图谱
        </Typography>
        <Typography variant="body2" color="text.secondary">
          选择任意科目进入 DAG 学习路径、节点目标与 FSRS 留存详情
        </Typography>
      </Box>

      {/* MD3 Toolbar: Filter Chips + Pill Search Bar */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        alignItems={{ sm: "center" }}
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {STATUS_FILTERS.map((f) => (
            <Md3FilterChip
              key={f.value}
              label={`${f.label} (${counts[f.value]})`}
              selected={statusFilter === f.value}
              onClick={() => setStatusFilter(f.value)}
            />
          ))}
        </Stack>

        <TextField
          size="small"
          placeholder="搜索科目、分类或标签..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{
            width: { xs: "100%", sm: 290 },
            "& .MuiOutlinedInput-root": {
              borderRadius: md3.shape.full,
              bgcolor: md3.surfaceContainerHigh,
              "& fieldset": { borderColor: "transparent" },
              "&:hover fieldset": { borderColor: md3.outlineVariant },
              "&.Mui-focused fieldset": { borderColor: md3.primary },
            },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: md3.onSurfaceVariant }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {filtered.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 7, textAlign: "center" }}>
            <MenuBookOutlinedIcon sx={{ fontSize: 36, color: md3.outline, mb: 1 }} />
            <Typography variant="body1" color="text.secondary">
              没有匹配的科目记录。
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.25}>
          {filtered.map((s) => {
            const pct =
              s.total_nodes > 0 ? Math.round((s.completed_nodes / s.total_nodes) * 100) : 0;
            return (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={s.id}>
                <Card
                  sx={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    "&:hover": {
                      bgcolor: md3.surfaceContainer,
                      boxShadow: md3.elevation.level1,
                    },
                  }}
                >
                  <CardActionArea
                    onClick={() => navigate(`/subjects/${s.id}`)}
                    sx={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                    }}
                  >
                    <CardContent
                      sx={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        gap: 1.5,
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: 1.25,
                        }}
                      >
                        <Typography variant="subtitle1" sx={{ fontSize: "1.05rem", lineHeight: 1.35 }}>
                          {s.title}
                        </Typography>
                        <SubjectStatusChip status={s.status} />
                      </Box>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          minHeight: 42,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {s.description || "暂无科目简介"}
                      </Typography>

                      {/* Progress Block */}
                      <Box sx={{ mt: "auto", pt: 0.5 }}>
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "baseline",
                            mb: 0.75,
                          }}
                        >
                          <Typography variant="caption" color="text.secondary">
                            节点 {s.completed_nodes}/{s.total_nodes} · 知识点{" "}
                            {s.mastered_knowledge_points}/{s.total_knowledge_points}
                          </Typography>
                          <Typography
                            variant="caption"
                            fontWeight={700}
                            sx={{
                              fontFamily: '"JetBrains Mono", monospace',
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {pct}%
                          </Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={pct} sx={{ height: 6 }} />
                      </Box>

                      {/* Clean Metadata Footer */}
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                          pt: 1,
                          borderTop: `1px solid ${md3.outlineVariant}`,
                        }}
                      >
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {s.category} · 门槛 ≥ {MASTERY_META[s.mastery_threshold].label}
                        </Typography>
                        {s.due_review_count > 0 && (
                          <Chip
                            size="small"
                            label={`待复习 ${s.due_review_count}`}
                            sx={{
                              height: 22,
                              borderRadius: md3.shape.small,
                              fontWeight: 600,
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
