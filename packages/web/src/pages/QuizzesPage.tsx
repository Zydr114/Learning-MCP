import type { QuizStatus, QuizSummary } from "@learning-mcp/shared";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { QuizStatusChip } from "../components/MasteryChip";

const QUIZ_TYPE_LABELS = {
  node_assessment: "节点过关测验",
  review: "遗忘复习测验",
  diagnostic: "摸底诊断测验",
} as const;

const TABS: Array<{ value: QuizStatus | "all"; label: string }> = [
  { value: "all", label: "全部" },
  { value: "pending", label: "待作答" },
  { value: "submitted", label: "待 Agent 批改" },
  { value: "graded", label: "已批改" },
];

export function QuizzesPage() {
  const { md3 } = useTheme();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<QuizStatus | "all">("all");

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .listQuizzes(statusTab === "all" ? undefined : { status: statusTab })
      .then(setQuizzes)
      .catch((err) => setError(err instanceof Error ? err.message : "加载测验列表失败"))
      .finally(() => setLoading(false));
  }, [statusTab]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">测验中心</Typography>
        <Typography variant="body2" color="text.secondary">
          由 Agent 出的随堂测验与复习试卷均会持久化在这里，提交后自动回传 Agent 批改
        </Typography>
      </Box>

      <Tabs
        value={statusTab}
        onChange={(_e, v) => setStatusTab(v)}
        sx={{ borderBottom: `1px solid ${md3.outlineVariant}` }}
      >
        {TABS.map((t) => (
          <Tab key={t.value} value={t.value} label={t.label} />
        ))}
      </Tabs>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : quizzes.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: "center" }}>
            <AssignmentOutlinedIcon sx={{ fontSize: 40, color: md3.outline, mb: 1 }} />
            <Typography variant="body1" color="text.secondary">
              当前分类下暂无测验记录。
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={1.5}>
          {quizzes.map((quiz) => (
            <Card key={quiz.id}>
              <CardContent
                sx={{
                  display: "flex",
                  alignItems: { xs: "flex-start", sm: "center" },
                  justifyContent: "space-between",
                  flexDirection: { xs: "column", sm: "row" },
                  gap: 2,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={0.5}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      {quiz.title}
                    </Typography>
                    <QuizStatusChip status={quiz.status} />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={QUIZ_TYPE_LABELS[quiz.quiz_type]}
                    />
                  </Stack>

                  <Typography variant="body2" color="text.secondary">
                    {quiz.subject_title}
                    {quiz.node_title ? ` · ${quiz.node_title}` : ""} · 共 {quiz.question_count} 题
                  </Typography>

                  <Typography variant="caption" color="text.secondary">
                    创建于 {new Date(quiz.created_at).toLocaleString("zh-CN")}
                    {quiz.submitted_at
                      ? ` · 提交于 ${new Date(quiz.submitted_at).toLocaleString("zh-CN")}`
                      : ""}
                    {quiz.graded_at
                      ? ` · 批改于 ${new Date(quiz.graded_at).toLocaleString("zh-CN")}`
                      : ""}
                  </Typography>
                </Box>

                <Button
                  variant={quiz.status === "pending" ? "contained" : "outlined"}
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => navigate(`/quizzes/${quiz.id}`)}
                  sx={{ flexShrink: 0 }}
                >
                  {quiz.status === "pending"
                    ? "开始作答"
                    : quiz.status === "submitted"
                      ? "查看已交答卷"
                      : "查看批改详情"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
