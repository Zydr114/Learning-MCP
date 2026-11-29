import {
  MASTERY_LEVELS,
  MASTERY_META,
  type LearningOverview,
  type MasteryLevel,
} from "@learning-mcp/shared";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssignmentLateOutlinedIcon from "@mui/icons-material/AssignmentLateOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HourglassTopOutlinedIcon from "@mui/icons-material/HourglassTopOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import {
  ForgettingChip,
  SubjectStatusChip,
} from "../components/MasteryChip";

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
      <Box sx={{ display: "flex", justifyContent: "center", py: 12 }}>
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
  const dueTotal = stats.critical_review_count + stats.due_review_count;
  const masteredCount =
    stats.mastery_distribution.mastered + stats.mastery_distribution.expert;
  const nodePct =
    stats.total_nodes > 0
      ? Math.round((stats.completed_nodes / stats.total_nodes) * 100)
      : 0;

  const masterySegmentColors: Record<MasteryLevel, string> = {
    unlearned: md3.outlineVariant,
    unfamiliar: md3.error,
    aware: md3.warning,
    familiar: md3.primary,
    mastered: md3.success,
    expert: md3.tertiary,
  };

  const reviewTilePalette =
    stats.critical_review_count > 0
      ? {
          bg: md3.errorContainer,
          fg: md3.onErrorContainer,
          sub: alpha(md3.onErrorContainer, 0.78),
        }
      : stats.due_review_count > 0
        ? {
            bg: md3.warningContainer,
            fg: md3.onWarningContainer,
            sub: alpha(md3.onWarningContainer, 0.78),
          }
        : {
            bg: md3.surfaceContainerLow,
            fg: md3.onSurface,
            sub: md3.onSurfaceVariant,
          };

  return (
    <Stack spacing={3}>
      {/* Clean Page Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ mb: 0.5 }}>
            你好，{overview.profile.display_name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            跨 Agent 同步的个人知识图谱与 FSRS 记忆调度
          </Typography>
        </Box>
        <Tooltip title="刷新数据">
          <IconButton
            onClick={load}
            disabled={loading}
            aria-label="刷新总览"
            sx={{ bgcolor: md3.surfaceContainerLow }}
          >
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Priority Action Banners (Only when actionable quizzes exist) */}
      {(overview.pending_quizzes.length > 0 ||
        overview.submitted_ungraded_quizzes.length > 0) && (
        <Stack spacing={1.5}>
          {overview.pending_quizzes.length > 0 && (
            <Box
              sx={{
                px: 2.5,
                py: 2,
                borderRadius: md3.shape.large,
                bgcolor: md3.primaryContainer,
                color: md3.onPrimaryContainer,
                display: "flex",
                alignItems: { xs: "flex-start", sm: "center" },
                justifyContent: "space-between",
                flexDirection: { xs: "column", sm: "row" },
                gap: 2,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.75, minWidth: 0 }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: md3.shape.medium,
                    bgcolor: alpha(md3.onPrimaryContainer, 0.1),
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <AssignmentLateOutlinedIcon fontSize="small" />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" sx={{ color: "inherit" }}>
                    有 {overview.pending_quizzes.length} 份测验待完成
                  </Typography>
                  <Typography
                    variant="body2"
                    noWrap
                    sx={{ color: alpha(md3.onPrimaryContainer, 0.82) }}
                  >
                    {overview.pending_quizzes[0]!.title}
                  </Typography>
                </Box>
              </Box>
              <Button
                variant="contained"
                size="small"
                endIcon={<ArrowForwardIcon fontSize="small" />}
                onClick={() => navigate(`/quizzes/${overview.pending_quizzes[0]!.id}`)}
                sx={{ flexShrink: 0 }}
              >
                立即作答
              </Button>
            </Box>
          )}

          {overview.submitted_ungraded_quizzes.length > 0 && (
            <Box
              sx={{
                px: 2.5,
                py: 1.75,
                borderRadius: md3.shape.large,
                bgcolor: md3.warningContainer,
                color: md3.onWarningContainer,
                display: "flex",
                alignItems: { xs: "flex-start", sm: "center" },
                justifyContent: "space-between",
                flexDirection: { xs: "column", sm: "row" },
                gap: 2,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                <HourglassTopOutlinedIcon fontSize="small" />
                <Typography variant="body2" sx={{ color: "inherit" }}>
                  <strong>{overview.submitted_ungraded_quizzes.length}</strong>{" "}
                  份答卷已提交，等待 Agent 批改并更新 FSRS 记忆参数
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={() =>
                  navigate(`/quizzes/${overview.submitted_ungraded_quizzes[0]!.id}`)
                }
                sx={{
                  flexShrink: 0,
                  borderColor: alpha(md3.onWarningContainer, 0.4),
                  color: md3.onWarningContainer,
                }}
              >
                查看答卷
              </Button>
            </Box>
          )}
        </Stack>
      )}

      {/* Key Metrics Bento Row */}
      <Grid container spacing={2}>
        {/* Primary Attention KPI: Reviews Due */}
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card
            sx={{
              height: "100%",
              bgcolor: reviewTilePalette.bg,
              color: reviewTilePalette.fg,
            }}
          >
            <CardActionArea onClick={() => navigate("/review")} sx={{ height: "100%" }}>
              <CardContent
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <Typography
                  variant="caption"
                  fontWeight={600}
                  sx={{ color: reviewTilePalette.sub }}
                >
                  今日待复习
                </Typography>
                <Typography
                  variant="h4"
                  sx={{
                    my: 1,
                    fontFamily: '"JetBrains Mono", monospace',
                    fontVariantNumeric: "tabular-nums",
                    color: reviewTilePalette.fg,
                  }}
                >
                  {dueTotal}
                </Typography>
                <Typography variant="caption" sx={{ color: reviewTilePalette.sub }}>
                  {dueTotal > 0
                    ? `严重预警 ${stats.critical_review_count} · 近期到期 ${stats.upcoming_review_count}`
                    : `近期到期 ${stats.upcoming_review_count} · 状态良好`}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        </Grid>

        {/* Node Completion KPI */}
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  节点通关进度
                </Typography>
                <Typography
                  variant="caption"
                  fontWeight={700}
                  sx={{
                    color: md3.primary,
                    fontFamily: '"JetBrains Mono", monospace',
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {nodePct}%
                </Typography>
              </Box>
              <Typography
                variant="h4"
                sx={{
                  my: 1,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {stats.completed_nodes}
                <Typography
                  component="span"
                  variant="h6"
                  color="text.secondary"
                  sx={{ fontFamily: '"JetBrains Mono", monospace', fontWeight: 400 }}
                >
                  /{stats.total_nodes}
                </Typography>
              </Typography>
              <LinearProgress variant="determinate" value={nodePct} sx={{ height: 5 }} />
            </CardContent>
          </Card>
        </Grid>

        {/* Active Subjects KPI */}
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card sx={{ height: "100%" }}>
            <CardActionArea onClick={() => navigate("/subjects")} sx={{ height: "100%" }}>
              <CardContent
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  活跃科目
                </Typography>
                <Typography
                  variant="h4"
                  sx={{
                    my: 1,
                    fontFamily: '"JetBrains Mono", monospace',
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {stats.active_subjects}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  已完结 {stats.completed_subjects} · 已归档 {stats.archived_subjects}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        </Grid>

        {/* Mastered Knowledge Points KPI */}
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                掌握以上知识点
              </Typography>
              <Typography
                variant="h4"
                sx={{
                  my: 1,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {masteredCount}
                <Typography
                  component="span"
                  variant="h6"
                  color="text.secondary"
                  sx={{ fontFamily: '"JetBrains Mono", monospace', fontWeight: 400 }}
                >
                  /{stats.total_knowledge_points}
                </Typography>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                进行中学习节点 {stats.in_progress_nodes} 个
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Main Asymmetric Content Grid (7:5 Focus Split) */}
      <Grid container spacing={2.5} alignItems="flex-start">
        {/* Left Primary Column: Urgent Reviews + Active Nodes */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2.5}>
            {/* FSRS Priority Review Queue */}
            <Card>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    mb: 2,
                  }}
                >
                  <Box>
                    <Typography variant="subtitle1">FSRS 优先复习</Typography>
                    <Typography variant="caption" color="text.secondary">
                      按实时记忆留存率排序，点击直接定位图谱节点
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    endIcon={<ArrowForwardIcon fontSize="small" />}
                    onClick={() => navigate("/review")}
                  >
                    全部队列
                  </Button>
                </Box>

                {overview.top_review_items.length === 0 ? (
                  <Box
                    sx={{
                      py: 5,
                      px: 2,
                      textAlign: "center",
                      borderRadius: md3.shape.medium,
                      bgcolor: md3.surfaceContainer,
                    }}
                  >
                    <CheckCircleOutlineIcon sx={{ fontSize: 32, color: md3.success, mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      暂无急需复习的知识点，当前记忆留存状态良好。
                    </Typography>
                  </Box>
                ) : (
                  <Stack divider={<Divider sx={{ opacity: 0.6 }} />}>
                    {overview.top_review_items.slice(0, 6).map((item) => {
                      const pct = Math.round(item.fsrs.retrievability * 100);
                      const barColor =
                        item.fsrs.forgetting_status === "critical"
                          ? md3.error
                          : item.fsrs.forgetting_status === "due"
                            ? md3.warning
                            : item.fsrs.forgetting_status === "upcoming"
                              ? md3.primary
                              : md3.success;

                      return (
                        <Box
                          key={item.knowledge_point_id}
                          onClick={() =>
                            navigate(
                              `/subjects/${item.subject_id}?node=${encodeURIComponent(item.node_id)}`,
                            )
                          }
                          sx={{
                            py: 1.5,
                            px: 1.25,
                            mx: -1.25,
                            borderRadius: md3.shape.medium,
                            cursor: "pointer",
                            transition: "background-color 140ms ease",
                            "&:hover": { bgcolor: md3.surfaceContainer },
                          }}
                        >
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1.5,
                              mb: 1,
                            }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="subtitle2" noWrap>
                                {item.title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                                {item.subject_title} · {item.node_title}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
                              <ForgettingChip status={item.fsrs.forgetting_status} />
                              <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{
                                  minWidth: 34,
                                  textAlign: "right",
                                  fontFamily: '"JetBrains Mono", monospace',
                                  fontVariantNumeric: "tabular-nums",
                                  color: barColor,
                                }}
                              >
                                {pct}%
                              </Typography>
                            </Stack>
                          </Box>
                          <LinearProgress
                            variant="determinate"
                            value={pct}
                            sx={{
                              height: 4,
                              bgcolor: alpha(barColor, 0.16),
                              "& .MuiLinearProgress-bar": { bgcolor: barColor },
                            }}
                          />
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </CardContent>
            </Card>

            {/* Currently Active Learning Nodes */}
            {overview.active_nodes.length > 0 && (
              <Card>
                <CardContent>
                  <Typography variant="subtitle1" sx={{ mb: 1.5 }}>
                    正在进行的学习节点
                  </Typography>
                  <Stack spacing={1}>
                    {overview.active_nodes.slice(0, 4).map((node) => {
                      const kpPct =
                        node.total_kp_count > 0
                          ? Math.round((node.completed_kp_count / node.total_kp_count) * 100)
                          : 0;
                      return (
                        <Box
                          key={node.node_id}
                          onClick={() =>
                            navigate(
                              `/subjects/${node.subject_id}?node=${encodeURIComponent(node.node_id)}`,
                            )
                          }
                          sx={{
                            px: 1.75,
                            py: 1.25,
                            borderRadius: md3.shape.medium,
                            bgcolor: md3.surfaceContainer,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1.5,
                            cursor: "pointer",
                            transition: "background-color 140ms ease",
                            "&:hover": { bgcolor: md3.surfaceContainerHigh },
                          }}
                        >
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                            <PlayCircleOutlineIcon fontSize="small" sx={{ color: md3.primary, flexShrink: 0 }} />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="subtitle2" noWrap>
                                {node.node_title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                                {node.subject_title}
                              </Typography>
                            </Box>
                          </Box>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              flexShrink: 0,
                              fontFamily: '"JetBrains Mono", monospace',
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {node.completed_kp_count}/{node.total_kp_count} ({kpPct}%)
                          </Typography>
                        </Box>
                      );
                    })}
                  </Stack>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>

        {/* Right Secondary Column: Subjects + Mastery Distribution */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2.5}>
            {/* Subjects Progress */}
            <Card>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    mb: 2,
                  }}
                >
                  <Typography variant="subtitle1">科目进度</Typography>
                  <Button
                    size="small"
                    endIcon={<ArrowForwardIcon fontSize="small" />}
                    onClick={() => navigate("/subjects")}
                  >
                    全部科目
                  </Button>
                </Box>

                {overview.subjects.length === 0 ? (
                  <Box
                    sx={{
                      py: 4,
                      px: 2,
                      textAlign: "center",
                      borderRadius: md3.shape.medium,
                      bgcolor: md3.surfaceContainer,
                    }}
                  >
                    <MenuBookOutlinedIcon sx={{ fontSize: 32, color: md3.outline, mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      尚未创建科目，请在已接入本 MCP 的 Agent 对话中规划第一门科目。
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.25}>
                    {overview.subjects.slice(0, 5).map((subj) => {
                      const pct =
                        subj.total_nodes > 0
                          ? Math.round((subj.completed_nodes / subj.total_nodes) * 100)
                          : 0;
                      return (
                        <Box
                          key={subj.id}
                          onClick={() => navigate(`/subjects/${subj.id}`)}
                          sx={{
                            p: 1.75,
                            borderRadius: md3.shape.medium,
                            bgcolor: md3.surfaceContainer,
                            cursor: "pointer",
                            transition: "background-color 140ms ease",
                            "&:hover": { bgcolor: md3.surfaceContainerHigh },
                          }}
                        >
                          <Box
                            sx={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 1,
                              mb: 0.75,
                            }}
                          >
                            <Typography variant="subtitle2" noWrap>
                              {subj.title}
                            </Typography>
                            <SubjectStatusChip status={subj.status} />
                          </Box>
                          <Box
                            sx={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              mb: 0.75,
                            }}
                          >
                            <Typography variant="caption" color="text.secondary">
                              {subj.completed_nodes}/{subj.total_nodes} 节点 · 达标{" "}
                              {subj.mastered_knowledge_points}/{subj.total_knowledge_points}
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
                          <LinearProgress variant="determinate" value={pct} sx={{ height: 5 }} />
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </CardContent>
            </Card>

            {/* Compact Stacked Mastery Distribution */}
            {stats.total_knowledge_points > 0 && (
              <Card>
                <CardContent>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      mb: 1.5,
                    }}
                  >
                    <Typography variant="subtitle1">掌握度分布</Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: '"JetBrains Mono", monospace' }}
                    >
                      共 {stats.total_knowledge_points} 项
                    </Typography>
                  </Box>

                  {/* Segmented Horizontal Bar */}
                  <Box
                    sx={{
                      display: "flex",
                      height: 10,
                      borderRadius: md3.shape.full,
                      overflow: "hidden",
                      bgcolor: md3.surfaceContainerHighest,
                      gap: "2px",
                      mb: 2,
                    }}
                  >
                    {MASTERY_LEVELS.map((lvl) => {
                      const count = stats.mastery_distribution[lvl];
                      if (count <= 0) return null;
                      const widthPct = (count / stats.total_knowledge_points) * 100;
                      return (
                        <Tooltip
                          key={lvl}
                          title={`${MASTERY_META[lvl].label}: ${count} (${Math.round(widthPct)}%)`}
                        >
                          <Box
                            sx={{
                              width: `${widthPct}%`,
                              bgcolor: masterySegmentColors[lvl],
                              minWidth: 4,
                            }}
                          />
                        </Tooltip>
                      );
                    })}
                  </Box>

                  {/* Clean 2-column Legend */}
                  <Grid container spacing={1}>
                    {MASTERY_LEVELS.map((lvl) => (
                      <Grid size={{ xs: 6 }} key={lvl}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            px: 1,
                            py: 0.5,
                            borderRadius: md3.shape.small,
                            bgcolor: md3.surfaceContainer,
                          }}
                        >
                          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                bgcolor: masterySegmentColors[lvl],
                                flexShrink: 0,
                              }}
                            />
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {MASTERY_META[lvl].label}
                            </Typography>
                          </Box>
                          <Typography
                            variant="caption"
                            fontWeight={700}
                            sx={{
                              fontFamily: '"JetBrains Mono", monospace',
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {stats.mastery_distribution[lvl]}
                          </Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
