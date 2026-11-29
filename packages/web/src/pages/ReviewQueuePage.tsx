import type {
  ForgettingStatus,
  ReviewQueueItem,
  SubjectSummary,
} from "@learning-mcp/shared";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import { ForgettingChip, MasteryChip, Md3FilterChip } from "../components/MasteryChip";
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

  const statusChips = [
    { value: "all" as const, label: `全部 (${items.length})` },
    { value: "critical" as const, label: `遗忘预警 (${counts.critical})` },
    { value: "due" as const, label: `待复习 (${counts.due})` },
    { value: "upcoming" as const, label: `近期到期 (${counts.upcoming})` },
    ...(includeFresh
      ? [{ value: "fresh" as const, label: `记忆稳固 (${counts.fresh})` }]
      : []),
  ];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          遗忘与复习队列
        </Typography>
        <Typography variant="body2" color="text.secondary">
          按 FSRS 实时记忆留存率排序（已完结科目持续追踪，归档科目自动排除）
        </Typography>
      </Box>

      {/* Streamlined Borderless Filter & Search Controls */}
      <Stack spacing={1.75}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ md: "center" }}
        >
          <FormControl size="small" sx={{ minWidth: 210 }}>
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
            sx={{
              flex: 1,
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

          <FormControlLabel
            sx={{ ml: { md: 0.5 }, flexShrink: 0 }}
            control={
              <Switch
                checked={includeFresh}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeFresh(checked);
                  if (!checked && statusFilter === "fresh") {
                    setStatusFilter("all");
                  }
                }}
              />
            }
            label={
              <Typography variant="body2" color="text.secondary">
                含记忆稳固项
              </Typography>
            }
          />
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {statusChips.map((f) => (
            <Md3FilterChip
              key={f.value}
              label={f.label}
              selected={statusFilter === f.value}
              onClick={() => setStatusFilter(f.value)}
            />
          ))}
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
          <CircularProgress />
        </Box>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 7, textAlign: "center" }}>
            <CheckCircleOutlineIcon sx={{ fontSize: 36, color: md3.success, mb: 1 }} />
            <Typography variant="body1" color="text.secondary">
              当前筛选条件下没有待复习知识点。
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.25}>
          {filtered.map((item) => (
            <Grid size={{ xs: 12, lg: 6 }} key={item.knowledge_point_id}>
              <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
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
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1" sx={{ lineHeight: 1.35 }}>
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                        {item.subject_title} · {item.node_title}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.5} flexShrink={0}>
                      <MasteryChip level={item.mastery_level} />
                      <ForgettingChip status={item.fsrs.forgetting_status} />
                    </Stack>
                  </Box>

                  {item.summary && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {item.summary}
                    </Typography>
                  )}

                  <RetentionBar fsrs={item.fsrs} />

                  <Box
                    sx={{
                      mt: "auto",
                      pt: 1.5,
                      borderTop: `1px solid ${md3.outlineVariant}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 1.5,
                    }}
                  >
                    {item.fsrs.stability > 0 ? (
                      <Box
                        sx={{
                          px: 1,
                          py: 0.5,
                          borderRadius: md3.shape.small,
                          bgcolor: md3.surfaceContainerLowest,
                        }}
                      >
                        <DecayCurveSvg
                          stability={item.fsrs.stability}
                          elapsedDays={item.fsrs.elapsed_days + item.fsrs.overdue_days}
                          width={200}
                          height={68}
                        />
                      </Box>
                    ) : (
                      <Box />
                    )}

                    <Button
                      size="small"
                      variant="contained"
                      color="secondary"
                      endIcon={<OpenInNewIcon sx={{ fontSize: "15px !important" }} />}
                      onClick={() =>
                        navigate(
                          `/subjects/${item.subject_id}?node=${encodeURIComponent(item.node_id)}`,
                        )
                      }
                    >
                      定位节点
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
