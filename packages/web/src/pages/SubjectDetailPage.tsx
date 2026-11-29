import {
  MASTERY_META,
  type KnowledgePoint,
  type ReviewLog,
  type SubjectDetail,
} from "@learning-mcp/shared";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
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
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
        p: 1.5,
        borderRadius: 3,
        bgcolor: md3.surfaceContainerLowest,
        border: `1px solid ${md3.outlineVariant}`,
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
        <Typography variant="subtitle2" fontWeight={600}>
          {kp.title}
        </Typography>
        <Stack direction="row" spacing={0.5} flexShrink={0}>
          <MasteryChip level={kp.mastery_level} />
          <ForgettingChip status={kp.fsrs.forgetting_status} />
        </Stack>
      </Box>

      {kp.summary && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {kp.summary}
        </Typography>
      )}

      <Box sx={{ mt: 1.25 }}>
        <RetentionBar fsrs={kp.fsrs} />
      </Box>

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontFamily: '"JetBrains Mono", monospace' }}
        >
          {kp.id}
        </Typography>
        <Button size="small" startIcon={<HistoryIcon />} onClick={toggleHistory}>
          {expanded ? "收起记录" : "曲线与历史"}
        </Button>
      </Box>

      <Collapse in={expanded}>
        <Divider sx={{ my: 1.25 }} />
        {kp.mastery_level !== "unlearned" && kp.fsrs.stability > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
              FSRS 记忆衰减曲线
            </Typography>
            <DecayCurveSvg
              stability={kp.fsrs.stability}
              elapsedDays={kp.fsrs.elapsed_days + kp.fsrs.overdue_days}
              width={320}
              height={96}
            />
          </Box>
        )}

        {loadingLogs ? (
          <CircularProgress size={18} />
        ) : !logs || logs.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            暂无历史测验/复习记录。
          </Typography>
        ) : (
          <Stack spacing={0.75}>
            {logs.slice(0, 6).map((log) => (
              <Box
                key={log.id}
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor: md3.surfaceContainerLow,
                  fontSize: "0.78rem",
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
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
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getSubjectDetail(id)
      .then((res) => {
        setSubject(res);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载科目详情失败"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !subject) {
    return <Alert severity="error">{error ?? "未找到该科目"}</Alert>;
  }

  const selectedNode = subject.nodes.find((n) => n.id === selectedNodeId) ?? null;

  return (
    <Stack spacing={2.5}>
      <Box>
        <Button
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate("/subjects")}
          sx={{ mb: 1, px: 1 }}
        >
          返回科目列表
        </Button>

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 1.5 }}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant="h5">{subject.title}</Typography>
              <SubjectStatusChip status={subject.status} />
              <Chip size="small" variant="outlined" label={subject.category} />
              <Chip
                size="small"
                variant="outlined"
                label={`通关门槛 ≥ ${MASTERY_META[subject.mastery_threshold].label}`}
              />
            </Stack>
            {subject.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                {subject.description}
              </Typography>
            )}
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontFamily: '"JetBrains Mono", monospace' }}
          >
            {subject.id}
          </Typography>
        </Box>
      </Box>

      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        sx={{ borderBottom: `1px solid ${md3.outlineVariant}` }}
      >
        <Tab label={`DAG 知识图谱 (${subject.nodes.length} 节点)`} />
        <Tab label={`来源材料 (${subject.materials.length})`} />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
            <Typography variant="caption" color="text.secondary">
              点击任意节点查看目标、来源材料与知识点 FSRS 详情：
            </Typography>
            <NodeStatusChip status="locked" />
            <NodeStatusChip status="available" />
            <NodeStatusChip status="in_progress" />
            <NodeStatusChip status="completed" />
          </Stack>

          <DagGraph
            nodes={subject.nodes}
            edges={subject.edges}
            threshold={subject.mastery_threshold}
            selectedNodeId={selectedNodeId}
            onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
          />
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={1.5}>
          {subject.materials.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: "center" }}>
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
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <DescriptionOutlinedIcon fontSize="small" color="primary" />
                        <Typography variant="subtitle1">{m.title}</Typography>
                      </Stack>
                      <Stack direction="row" spacing={0.75}>
                        <Chip size="small" variant="outlined" label={m.material_type} />
                        {m.chapter_ref && <Chip size="small" label={m.chapter_ref} />}
                        {linkedNode && (
                          <Chip
                            size="small"
                            label={`节点: ${linkedNode.title}`}
                            onClick={() => {
                              setTab(0);
                              setSelectedNodeId(linkedNode.id);
                            }}
                          />
                        )}
                      </Stack>
                    </Box>
                    {m.summary && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {m.summary}
                      </Typography>
                    )}
                    {m.location && (
                      <Box sx={{ mt: 1 }}>
                        {isHttp ? (
                          <Link href={m.location} target="_blank" rel="noreferrer" variant="caption">
                            {m.location}
                          </Link>
                        ) : (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontFamily: '"JetBrains Mono", monospace' }}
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

      {/* Right Side Sheet for Selected DAG Node */}
      <Drawer
        anchor="right"
        open={Boolean(selectedNode)}
        onClose={() => setSelectedNodeId(null)}
        sx={{
          "& .MuiDrawer-paper": {
            width: { xs: "100%", sm: 440 },
            p: 2.5,
          },
        }}
      >
        {selectedNode && (
          <Stack spacing={2}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                  <NodeStatusChip status={selectedNode.status} />
                  <Typography variant="caption" color="text.secondary">
                    预计 {selectedNode.estimated_minutes} 分钟
                  </Typography>
                </Stack>
                <Typography variant="h6">{selectedNode.title}</Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontFamily: '"JetBrains Mono", monospace' }}
                >
                  {selectedNode.id}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedNodeId(null)} aria-label="关闭抽屉">
                <CloseIcon />
              </IconButton>
            </Box>

            {selectedNode.description && (
              <Typography variant="body2" color="text.secondary">
                {selectedNode.description}
              </Typography>
            )}

            {selectedNode.skip_reason && (
              <Alert severity="info">
                跳过原因：{selectedNode.skip_reason}
              </Alert>
            )}

            {selectedNode.learning_objectives.length > 0 && (
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  学习目标
                </Typography>
                <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>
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
                <Typography variant="subtitle2" gutterBottom>
                  本节点参考材料
                </Typography>
                <Stack spacing={0.75}>
                  {selectedNode.materials.map((m) => (
                    <Box
                      key={m.id}
                      sx={{
                        p: 1,
                        borderRadius: 2,
                        bgcolor: md3.surfaceContainerLowest,
                        border: `1px solid ${md3.outlineVariant}`,
                      }}
                    >
                      <Typography variant="body2" fontWeight={500}>
                        {m.title} {m.chapter_ref ? `(${m.chapter_ref})` : ""}
                      </Typography>
                      {m.location && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ wordBreak: "break-all" }}
                        >
                          {m.location}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}

            <Divider />

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                知识点（共 {selectedNode.knowledge_points.length} 项）
              </Typography>
              <Stack spacing={1.25}>
                {selectedNode.knowledge_points.map((kp) => (
                  <KnowledgePointRowCard key={kp.id} kp={kp} />
                ))}
              </Stack>
            </Box>
          </Stack>
        )}
      </Drawer>
    </Stack>
  );
}
