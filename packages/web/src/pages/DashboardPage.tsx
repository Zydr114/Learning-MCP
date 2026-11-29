import {
  MASTERY_LEVELS,
  MASTERY_META,
  type LearningOverview,
} from "@learning-mcp/shared";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssignmentLateOutlinedIcon from "@mui/icons-material/AssignmentLateOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import {
  ForgettingChip,
  MasteryChip,
  SubjectStatusChip,
} from "../components/MasteryChip";
import { RetentionBar } from "../components/RetentionBar";

export function DashboardPage() {
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<LearningOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !overview) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !overview) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={load}>
            重试
          </Button>
        }
      >
        {error ?? "无法读取学习总览"}
      </Alert>
    );
  }

  const { stats } = overview;

  return (
    <Stack spacing={3}>
      {/* Header */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Box>
          <Typography variant="h5">
            你好，{overview.profile.display_name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            跨 Agent 同步的个人知识图景与 FSRS 实时记忆排程
          </Typography>
        </Box>
        <IconButton onClick={load} aria-label="刷新总览">
          <RefreshIcon />
        </IconButton>
      </Box>

      {/* Pending / Submitted Quiz Action Banners */}
      {overview.pending_quizzes.length > 0 && (
        <Alert
          icon={<AssignmentLateOutlinedIcon />}
          severity="info"
          sx={{
            bgcolor: md3.primaryContainer,
            color: md3.onPrimaryContainer,
            border: `1px solid ${md3.outlineVariant}`,
          }}
          action={
            <Button
              size="small"
              variant="contained"
              onClick={() => navigate(`/quizzes/${overview.pending_quizzes[0]!.id}`)}
            >
              立即作答
            </Button>
          }
        >
          你有 <strong>{overview.pending_quizzes.length}</strong> 份由 Agent 创建的测验待完成：
          「{overview.pending_quizzes[0]!.title}」
        </Alert>
      )}

      {overview.submitted_ungraded_quizzes.length > 0 && (
        <Alert
          icon={<WarningAmberOutlinedIcon />}
          severity="warning"
          sx={{
            bgcolor: md3.warningContainer,
            color: md3.onWarningContainer,
            border: `1px solid ${md3.outlineVariant}`,
          }}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() =>
                navigate(`/quizzes/${overview.submitted_ungraded_quizzes[0]!.id}`)
              }
            >
              查看状态
            </Button>
          }
        >
          有 <strong>{overview.submitted_ungraded_quizzes.length}</strong> 份测验已交卷，正在等待 Agent 拉取批改并更新掌握度。
        </Alert>
      )}

      {/* KPI Metric Cards */}
      <Grid container spacing={2}>
        {[
          {
            label: "活跃科目",
            value: stats.active_subjects,
            sub: `已完结 ${stats.completed_subjects} · 归档 ${stats.archived_subjects}`,
            bg: md3.surfaceContainerLowest,
          },
          {
            label: "学习节点进度",
            value: `${stats.completed_nodes}/${stats.total_nodes}`,
            sub: `当前进行中 ${stats.in_progress_nodes} 个节点`,
            bg: md3.surfaceContainerLowest,
          },
          {
            label: "今日待复习 / 预警",
            value: stats.critical_review_count + stats.due_review_count,
            sub: `严重遗忘预警 ${stats.critical_review_count} · 近期到期 ${stats.upcoming_review_count}`,
            bg:
              stats.critical_review_count > 0
                ? md3.errorContainer
                : stats.due_review_count > 0
                  ? md3.warningContainer
                  : md3.surfaceContainerLowest,
          },
          {
            label: "知识点总量",
            value: stats.total_knowledge_points,
            sub: `掌握/完全掌握 ${
              stats.mastery_distribution.mastered + stats.mastery_distribution.expert
            } 个`,
            bg: md3.surfaceContainerLowest,
          },
        ].map((metric) => (
          <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={metric.label}>
            <Card sx={{ height: "100%", bgcolor: metric.bg }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  {metric.label}
                </Typography>
                <Typography
                  variant="h4"
                  sx={{ my: 0.75, fontFamily: '"JetBrains Mono", monospace' }}
                >
                  {metric.value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {metric.sub}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Mastery Distribution Bar */}
      {stats.total_knowledge_points > 0 && (
        <Card>
          <CardContent>
            <Typography variant="subtitle1" gutterBottom>
              全局知识点掌握度分布
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {MASTERY_LEVELS.map((lvl) => (
                <Box
                  key={lvl}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.75,
                    px: 1.25,
                    py: 0.75,
                    borderRadius: 2.5,
                    bgcolor: md3.surfaceContainerLow,
                    border: `1px solid ${md3.outlineVariant}`,
                  }}
                >
                  <MasteryChip level={lvl} />
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    sx={{ fontFamily: '"JetBrains Mono", monospace' }}
                  >
                    {stats.mastery_distribution[lvl]}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={2.5}>
        {/* Urgent FSRS Review Queue */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 2,
                }}
              >
                <Typography variant="subtitle1">FSRS 优先复习清单</Typography>
                <Button
                  size="small"
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => navigate("/review")}
                >
                  全部队列
                </Button>
              </Box>

              {overview.top_review_items.length === 0 ? (
                <Box
                  sx={{
                    py: 4,
                    textAlign: "center",
                    bgcolor: md3.surfaceContainerLow,
                    borderRadius: 3,
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    当前暂无急需复习的知识点，记忆状态良好。
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={1.5}>
                  {overview.top_review_items.slice(0, 6).map((item) => (
                    <Box
                      key={item.knowledge_point_id}
                      onClick={() => navigate(`/subjects/${item.subject_id}`)}
                      sx={{
                        p: 1.5,
                        borderRadius: 3,
                        bgcolor: md3.surfaceContainerLow,
                        border: `1px solid ${md3.outlineVariant}`,
                        cursor: "pointer",
                        "&:hover": { bgcolor: md3.surfaceContainer },
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1,
                          mb: 0.75,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={600} noWrap>
                            {item.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {item.subject_title} · {item.node_title}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.5} flexShrink={0}>
                          <MasteryChip level={item.mastery_level} />
                          <ForgettingChip status={item.fsrs.forgetting_status} />
                        </Stack>
                      </Box>
                      <RetentionBar fsrs={item.fsrs} compact />
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Active Learning Nodes & Subjects */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 2,
                }}
              >
                <Typography variant="subtitle1">科目进度一览</Typography>
                <Button
                  size="small"
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => navigate("/subjects")}
                >
                  查看全部
                </Button>
              </Box>

              {overview.subjects.length === 0 ? (
                <Box
                  sx={{
                    py: 4,
                    px: 2,
                    textAlign: "center",
                    bgcolor: md3.surfaceContainerLow,
                    borderRadius: 3,
                  }}
                >
                  <MenuBookOutlinedIcon sx={{ fontSize: 36, color: md3.outline, mb: 1 }} />
                  <Typography variant="body2" color="text.secondary">
                    还没有创建任何学习科目。请在任意接入本 MCP 的 Agent 对话中规划并创建第一门科目吧！
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={1.5}>
                  {overview.subjects.slice(0, 6).map((subj) => {
                    const pct =
                      subj.total_nodes > 0
                        ? Math.round((subj.completed_nodes / subj.total_nodes) * 100)
                        : 0;
                    return (
                      <Card
                        key={subj.id}
                        sx={{ bgcolor: md3.surfaceContainerLow }}
                      >
                        <CardActionArea
                          onClick={() => navigate(`/subjects/${subj.id}`)}
                          sx={{ p: 1.75 }}
                        >
                          <Box
                            sx={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              mb: 0.75,
                              gap: 1,
                            }}
                          >
                            <Typography variant="subtitle2" fontWeight={600} noWrap>
                              {subj.title}
                            </Typography>
                            <Stack direction="row" spacing={0.5} flexShrink={0}>
                              <Chip size="small" variant="outlined" label={subj.category} />
                              <SubjectStatusChip status={subj.status} />
                            </Stack>
                          </Box>
                          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">
                              节点 {subj.completed_nodes}/{subj.total_nodes} · 达标知识点{" "}
                              {subj.mastered_knowledge_points}/{subj.total_knowledge_points}（门槛≥
                              {MASTERY_META[subj.mastery_threshold].label}）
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
                        </CardActionArea>
                      </Card>
                    );
                  })}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}
