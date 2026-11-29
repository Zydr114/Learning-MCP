import type {
  ForgettingStatus,
  ReviewQueueItem,
  SubjectSummary,
} from "@learning-mcp/shared";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { ForgettingChip, MasteryChip } from "../components/MasteryChip";
import { DecayCurveSvg, RetentionBar } from "../components/RetentionBar";

export function ReviewQueuePage() {
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState<string>("all");
  const [includeFresh, setIncludeFresh] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ForgettingStatus | "all">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    api.listSubjects().then(setSubjects).catch(() => undefined);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getReviewQueue({
        subject_id: subjectId === "all" ? undefined : subjectId,
        include_upcoming: true,
        include_fresh: includeFresh,
      })
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : "加载复习队列失败"))
      .finally(() => setLoading(false));
  }, [subjectId, includeFresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.fsrs.forgetting_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject_title.toLowerCase().includes(q) ||
        item.node_title.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, statusFilter, query]);

  const counts = useMemo(() => {
    const c = { critical: 0, due: 0, upcoming: 0, fresh: 0 };
    for (const i of items) {
      if (i.fsrs.forgetting_status in c) {
        c[i.fsrs.forgetting_status as keyof typeof c] += 1;
      }
    }
    return c;
  }, [items]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">遗忘与复习队列（FSRS）</Typography>
        <Typography variant="body2" color="text.secondary">
          根据 FSRS 实时记忆留存率自动排序（已完结科目持续追踪，归档科目自动排除）
        </Typography>
      </Box>

      {/* Filter Bar */}
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              alignItems={{ md: "center" }}
            >
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>筛选科目</InputLabel>
                <Select
                  label="筛选科目"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                >
                  <MenuItem value="all">全部未归档科目</MenuItem>
                  {subjects
                    .filter((s) => s.status !== "archived")
                    .map((s) => (
                      <MenuItem key={s.id} value={s.id}>
                        {s.title}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>

              <TextField
                size="small"
                placeholder="搜索知识点、节点或标签..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                sx={{ flex: 1 }}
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

              <FormControlLabel
                control={
                  <Switch
                    checked={includeFresh}
                    onChange={(e) => setIncludeFresh(e.target.checked)}
                  />
                }
                label="显示记忆稳固项"
              />
            </Stack>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {(
                [
                  { value: "all", label: `全部 (${items.length})` },
                  { value: "critical", label: `遗忘预警 (${counts.critical})` },
                  { value: "due", label: `待复习 (${counts.due})` },
                  { value: "upcoming", label: `近期到期 (${counts.upcoming})` },
                  ...(includeFresh
                    ? [{ value: "fresh" as const, label: `记忆稳固 (${counts.fresh})` }]
                    : []),
                ] as const
              ).map((f) => {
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
          </Stack>
        </CardContent>
      </Card>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: "center" }}>
            <Typography variant="body1" color="text.secondary">
              当前筛选条件下没有待复习知识点。
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2}>
          {filtered.map((item) => (
            <Grid size={{ xs: 12, lg: 6 }} key={item.knowledge_point_id}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 1,
                      mb: 1,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" fontWeight={600}>
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.subject_title} · {item.node_title}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.5} flexShrink={0}>
                      <MasteryChip level={item.mastery_level} />
                      <ForgettingChip status={item.fsrs.forgetting_status} />
                    </Stack>
                  </Box>

                  {item.summary && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                      {item.summary}
                    </Typography>
                  )}

                  <RetentionBar fsrs={item.fsrs} />

                  <Box
                    sx={{
                      mt: 1.5,
                      pt: 1.25,
                      borderTop: `1px solid ${md3.outlineVariant}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 1,
                    }}
                  >
                    {item.fsrs.stability > 0 ? (
                      <DecayCurveSvg
                        stability={item.fsrs.stability}
                        elapsedDays={item.fsrs.elapsed_days + item.fsrs.overdue_days}
                        width={220}
                        height={76}
                      />
                    ) : (
                      <Box />
                    )}

                    <Button
                      size="small"
                      endIcon={<OpenInNewIcon />}
                      onClick={() => navigate(`/subjects/${item.subject_id}`)}
                    >
                      查看所属图谱
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
