import {
  MASTERY_META,
  type KnowledgePoint,
  type ReviewLog,
  type SubjectDetail,
} from "@learning-mcp/shared";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import HistoryIcon from "@mui/icons-material/History";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  Link,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { DagGraph } from "../components/DagGraph";
import {
  ForgettingChip,
  MasteryChip,
  NodeStatusChip,
  SubjectStatusChip,
} from "../components/MasteryChip";
import { DecayCurveSvg, RetentionBar } from "../components/RetentionBar";

function KnowledgePointRowCard({ kp }: { kp: KnowledgePoint }) {
  const { md3 } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [logs, setLogs] = useState<ReviewLog[] | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const toggleHistory = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && logs === null) {
      setLoadingLogs(true);
      api
        .getKnowledgePointHistory(kp.id)
        .then((res) => setLogs(res.logs))
        .catch(() => setLogs([]))
        .finally(() => setLoadingLogs(false));
    }
  };

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: md3.shape.medium,
        bgcolor: md3.surfaceContainerLowest,
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 1,
        }}
      >
        <Typography variant="subtitle2" fontWeight={600}>
          {kp.title}
        </Typography>
        <Stack direction="row" spacing={0.5} flexShrink={0}>
          <MasteryChip level={kp.mastery_level} />
          <ForgettingChip status={kp.fsrs.forgetting_status} />
        </Stack>
      </Box>

      {kp.summary && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {kp.summary}
        </Typography>
      )}

      <Box sx={{ mt: 1.5 }}>
        <RetentionBar fsrs={kp.fsrs} />
      </Box>

      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 1 }}>
        <Button
          size="small"
          startIcon={<HistoryIcon fontSize="small" />}
          onClick={toggleHistory}
        >
          {expanded ? "收起曲线与历史" : "衰减曲线与历史"}
        </Button>
      </Box>

      <Collapse in={expanded}>
        <Divider sx={{ my: 1.5 }} />
        {kp.mastery_level !== "unlearned" && kp.fsrs.stability > 0 && (
          <Box sx={{ mb: 1.75 }}>
            <Typography variant="caption" color="text.secondary" display="block" mb={0.75}>
              FSRS 记忆衰减曲线
            </Typography>
            <DecayCurveSvg
              stability={kp.fsrs.stability}
              elapsedDays={kp.fsrs.elapsed_days + kp.fsrs.overdue_days}
              width={360}
              height={96}
            />
          </Box>
        )}

        {loadingLogs ? (
          <Box sx={{ py: 1 }}>
            <CircularProgress size={18} />
          </Box>
        ) : !logs || logs.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            暂无历史测验或复习记录。
          </Typography>
        ) : (
          <Stack spacing={1}>
            {logs.slice(0, 6).map((log) => (
              <Box
                key={log.id}
                sx={{
                  p: 1.25,
                  borderRadius: md3.shape.small,
                  bgcolor: md3.surfaceContainerLow,
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <MasteryChip level={log.mastery_level} />
                    <Typography variant="caption" color="text.secondary">
                      FSRS: {log.fsrs_rating}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(log.reviewed_at).toLocaleString("zh-CN")}
                  </Typography>
                </Box>
                {log.notes && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mt: 0.75 }}
                  >
                    {log.notes}
                  </Typography>
                )}
              </Box>
            ))}
          </Stack>
        )}
      </Collapse>
    </Box>
  );
}

export function SubjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => searchParams.get("node"),
  );
  const [tab, setTab] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getSubjectDetail(id)
      .then((res) => {
        setSubject(res);
        const paramNode = searchParams.get("node");
        if (paramNode && res.nodes.some((n) => n.id === paramNode)) {
          setSelectedNodeId(paramNode);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载科目详情失败"))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSelectNode = (nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    const next = new URLSearchParams(searchParams);
    if (nodeId) {
      next.set("node", nodeId);
    } else {
      next.delete("node");
    }
    setSearchParams(next, { replace: true });
  };

  const copyId = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToast(`已复制${label} ID：${value}`);
    } catch {
      setToast(`${label} ID：${value}`);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !subject) {
    return <Alert severity="error">{error ?? "未找到该科目"}</Alert>;
  }

  const selectedNode = subject.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const pct =
    subject.total_nodes > 0
      ? Math.round((subject.completed_nodes / subject.total_nodes) * 100)
      : 0;

  return (
    <Stack spacing={2.5}>
      {/* Compact Breadcrumb + Header */}
      <Box>
        <Button
          size="small"
          startIcon={<ArrowBackIcon fontSize="small" />}
          onClick={() => navigate("/subjects")}
          sx={{ mb: 1, ml: -1, color: md3.onSurfaceVariant }}
        >
          科目与图谱
        </Button>

        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0, maxWidth: 820 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="h4">{subject.title}</Typography>
              <SubjectStatusChip status={subject.status} />
            </Stack>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              {subject.category} · 通关门槛 ≥ {MASTERY_META[subject.mastery_threshold].label} · 进度{" "}
              {subject.completed_nodes}/{subject.total_nodes} 节点 ({pct}%)
            </Typography>

            {subject.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {subject.description}
              </Typography>
            )}
          </Box>

          <Tooltip title="点击复制科目 ID（供 Agent 工具引用）">
            <Chip
              size="small"
              icon={<ContentCopyIcon sx={{ fontSize: "14px !important" }} />}
              label={subject.id}
              onClick={() => void copyId(subject.id, "科目")}
              sx={{
                fontFamily: '"JetBrains Mono", monospace',
                bgcolor: md3.surfaceContainerLow,
                color: md3.onSurfaceVariant,
              }}
            />
          </Tooltip>
        </Box>
      </Box>

      {/* MD3 Primary Tabs */}
      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        sx={{ borderBottom: `1px solid ${md3.outlineVariant}` }}
      >
        <Tab label={`DAG 知识图谱 (${subject.nodes.length})`} />
        <Tab label={`来源材料 (${subject.materials.length})`} />
      </Tabs>

      {tab === 0 && (
        <Box>
          <DagGraph
            nodes={subject.nodes}
            edges={subject.edges}
            threshold={subject.mastery_threshold}
            selectedNodeId={selectedNodeId}
            onSelectNode={(nodeId) => handleSelectNode(nodeId)}
          />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 1, ml: 0.5 }}
          >
            提示：点击画布中任意节点，可在右侧抽屉查看学习目标、参考资料与 FSRS 留存曲线。
          </Typography>
        </Box>
      )}

      {tab === 1 && (
        <Stack spacing={1.5}>
          {subject.materials.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 6, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary">
                  暂未登记来源材料。
                </Typography>
              </CardContent>
            </Card>
          ) : (
            subject.materials.map((m) => {
              const linkedNode = m.node_id
                ? subject.nodes.find((n) => n.id === m.node_id)
                : null;
              const isHttp = /^https?:\/\//i.test(m.location);
              return (
                <Card key={m.id}>
                  <CardContent>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                        gap: 1.5,
                      }}
                    >
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box
                          sx={{
                            width: 36,
                            height: 36,
                            borderRadius: md3.shape.small,
                            bgcolor: md3.primaryContainer,
                            color: md3.onPrimaryContainer,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <DescriptionOutlinedIcon fontSize="small" />
                        </Box>
                        <Box>
                          <Typography variant="subtitle1">{m.title}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {m.material_type}
                            {m.chapter_ref ? ` · ${m.chapter_ref}` : ""}
                          </Typography>
                        </Box>
                      </Stack>

                      {linkedNode && (
                        <Chip
                          size="small"
                          label={`关联节点：${linkedNode.title}`}
                          onClick={() => {
                            setTab(0);
                            handleSelectNode(linkedNode.id);
                          }}
                          sx={{
                            bgcolor: md3.secondaryContainer,
                            color: md3.onSecondaryContainer,
                          }}
                        />
                      )}
                    </Box>

                    {m.summary && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                        {m.summary}
                      </Typography>
                    )}
                    {m.location && (
                      <Box sx={{ mt: 1.25 }}>
                        {isHttp ? (
                          <Link
                            href={m.location}
                            target="_blank"
                            rel="noreferrer"
                            variant="caption"
                            sx={{ wordBreak: "break-all" }}
                          >
                            {m.location}
                          </Link>
                        ) : (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              fontFamily: '"JetBrains Mono", monospace',
                              wordBreak: "break-all",
                            }}
                          >
                            {m.location}
                          </Typography>
                        )}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </Stack>
      )}

      {/* MD3 Modal Side Sheet for Selected DAG Node */}
      <Drawer
        anchor="right"
        open={Boolean(selectedNode)}
        onClose={() => handleSelectNode(null)}
        sx={{
          "& .MuiDrawer-paper": {
            width: { xs: "100%", sm: 460 },
            bgcolor: md3.surfaceContainerLow,
            borderRadius: { xs: 0, sm: `${md3.shape.extraLarge} 0 0 ${md3.shape.extraLarge}` },
            boxShadow: md3.elevation.level3,
          },
        }}
      >
        {selectedNode && (
          <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
            {/* Sticky Sheet Header */}
            <Box
              sx={{
                position: "sticky",
                top: 0,
                zIndex: 2,
                bgcolor: md3.surfaceContainerLow,
                px: 3,
                pt: 2.5,
                pb: 2,
                borderBottom: `1px solid ${md3.outlineVariant}`,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 1.5,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center" mb={0.75}>
                    <NodeStatusChip status={selectedNode.status} />
                    <Typography variant="caption" color="text.secondary">
                      预计 {selectedNode.estimated_minutes} 分钟
                    </Typography>
                  </Stack>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {selectedNode.title}
                  </Typography>
                </Box>
                <IconButton
                  onClick={() => handleSelectNode(null)}
                  aria-label="关闭节点详情"
                  sx={{ mt: -0.5, mr: -1 }}
                >
                  <CloseIcon />
                </IconButton>
              </Box>
            </Box>

            {/* Sheet Scrollable Content */}
            <Stack spacing={2.5} sx={{ p: 3, flex: 1, overflowY: "auto" }}>
              {selectedNode.description && (
                <Typography variant="body2" color="text.secondary">
                  {selectedNode.description}
                </Typography>
              )}

              {selectedNode.skip_reason && (
                <Alert severity="info">跳过原因：{selectedNode.skip_reason}</Alert>
              )}

              {selectedNode.learning_objectives.length > 0 && (
                <Box
                  sx={{
                    p: 2,
                    borderRadius: md3.shape.medium,
                    bgcolor: md3.surfaceContainer,
                  }}
                >
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    学习目标
                  </Typography>
                  <Stack component="ul" spacing={0.75} sx={{ m: 0, pl: 2.25 }}>
                    {selectedNode.learning_objectives.map((obj, idx) => (
                      <Typography component="li" variant="body2" key={idx}>
                        {obj}
                      </Typography>
                    ))}
                  </Stack>
                </Box>
              )}

              {selectedNode.materials.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    参考材料
                  </Typography>
                  <Stack spacing={1}>
                    {selectedNode.materials.map((m) => (
                      <Box
                        key={m.id}
                        sx={{
                          p: 1.5,
                          borderRadius: md3.shape.medium,
                          bgcolor: md3.surfaceContainerLowest,
                        }}
                      >
                        <Typography variant="body2" fontWeight={500}>
                          {m.title} {m.chapter_ref ? `(${m.chapter_ref})` : ""}
                        </Typography>
                        {m.location && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ wordBreak: "break-all", display: "block", mt: 0.25 }}
                          >
                            {m.location}
                          </Typography>
                        )}
                      </Box>
                    ))}
                  </Stack>
                </Box>
              )}

              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 1.25,
                  }}
                >
                  <Typography variant="subtitle2">
                    知识点（{selectedNode.knowledge_points.length} 项）
                  </Typography>
                  <Tooltip title="复制节点 ID">
                    <Button
                      size="small"
                      startIcon={<ContentCopyIcon sx={{ fontSize: "13px !important" }} />}
                      onClick={() => void copyId(selectedNode.id, "节点")}
                      sx={{
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: "0.72rem",
                        color: md3.onSurfaceVariant,
                        minHeight: 26,
                        px: 1,
                      }}
                    >
                      复制 ID
                    </Button>
                  </Tooltip>
                </Box>
                <Stack spacing={1.5}>
                  {selectedNode.knowledge_points.map((kp) => (
                    <KnowledgePointRowCard key={kp.id} kp={kp} />
                  ))}
                </Stack>
              </Box>
            </Stack>
          </Box>
        )}
      </Drawer>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Stack>
  );
}
