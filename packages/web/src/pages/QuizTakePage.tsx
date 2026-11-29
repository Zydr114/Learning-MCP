import {
  CONFIDENCE_LEVELS,
  CONFIDENCE_META,
  type ConfidenceLevel,
  type QuizAnswerImage,
  type QuizDetail,
  type QuizQuestionDetail,
} from "@learning-mcp/shared";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import RefreshIcon from "@mui/icons-material/Refresh";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  FormGroup,
  LinearProgress,
  Radio,
  RadioGroup,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { ImageUploader } from "../components/ImageUploader";
import { MarkdownView } from "../components/MarkdownView";
import { MasteryChip, QuizStatusChip } from "../components/MasteryChip";

const QUESTION_TYPE_LABELS = {
  single_choice: "单选题",
  multiple_choice: "多选题",
  true_false: "判断题",
  fill_blank: "填空题",
  short_answer: "简答 / 推导题",
  code: "编程题",
} as const;

const VERDICT_META = {
  correct: { label: "正确", tone: "success" as const },
  partial: { label: "部分正确", tone: "warning" as const },
  incorrect: { label: "有误", tone: "error" as const },
};

interface DraftAnswerState {
  value: string | boolean | string[] | null;
  confidence: ConfidenceLevel | null;
  user_note: string;
}

function draftStorageKey(quizId: string): string {
  return `learning-mcp-quiz-draft:${quizId}`;
}

function isQuestionAnswered(draft: DraftAnswerState | undefined, imageCount: number): boolean {
  if (imageCount > 0) return true;
  if (!draft) return false;
  const v = draft.value;
  if (typeof v === "boolean") return true;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "string") return v.trim().length > 0;
  return false;
}

function formatAnswerForDisplay(
  q: QuizQuestionDetail,
  val: string | boolean | string[] | null | undefined,
): string {
  if (val === null || val === undefined || val === "") return "（未作答）";
  if (typeof val === "boolean") return val ? "正确 (True)" : "错误 (False)";
  if (Array.isArray(val)) return val.length > 0 ? val.join(", ") : "（未作答）";
  if (q.question_type === "code") {
    return `\`\`\`\n${val}\n\`\`\``;
  }
  return String(val);
}

export function QuizTakePage() {
  const { id } = useParams<{ id: string }>();
  const { md3 } = useTheme();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, DraftAnswerState>>({});
  const [previewTabs, setPreviewTabs] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);

  const loadQuiz = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    api
      .getQuizDetail(id)
      .then((data) => {
        setQuiz(data);
        if (data.status === "pending") {
          let saved: Record<string, DraftAnswerState> = {};
          try {
            const raw = window.localStorage.getItem(draftStorageKey(data.id));
            if (raw) saved = JSON.parse(raw);
          } catch {
            saved = {};
          }
          const nextDrafts: Record<string, DraftAnswerState> = {};
          for (const q of data.questions) {
            nextDrafts[q.id] = saved[q.id] ?? {
              value: q.question_type === "multiple_choice" ? [] : null,
              confidence: null,
              user_note: "",
            };
          }
          setDrafts(nextDrafts);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载测验失败"))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const updateDraft = (qId: string, patch: Partial<DraftAnswerState>) => {
    setDrafts((prev) => {
      const next = {
        ...prev,
        [qId]: {
          ...(prev[qId] ?? { value: null, confidence: null, user_note: "" }),
          ...patch,
        },
      };
      if (quiz) {
        try {
          window.localStorage.setItem(draftStorageKey(quiz.id), JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
      }
      return next;
    });
  };

  const handleImagesChanged = (qId: string, nextImages: QuizAnswerImage[]) => {
    setQuiz((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === qId ? { ...q, images: nextImages } : q,
        ),
      };
    });
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        answers: quiz.questions.map((q) => {
          const d = drafts[q.id] ?? { value: null, confidence: null, user_note: "" };
          return {
            question_id: q.id,
            answer: d.value,
            confidence: d.confidence,
            user_note: d.user_note,
          };
        }),
      };
      const submitted = await api.submitQuiz(quiz.id, payload);
      setQuiz(submitted);
      window.localStorage.removeItem(draftStorageKey(quiz.id));
      setToast("答卷已提交！请复制下方提示语通知 Agent 批改。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交答卷失败");
    } finally {
      setSubmitting(false);
    }
  };

  const copyAgentPrompt = async () => {
    if (!quiz) return;
    const text = `我已完成测验《${quiz.title}》(quiz_id: ${quiz.id})，请调用 get_quiz_submission 拉取我的答卷与附图，严格按 5 级掌握度标准批改并更新 FSRS。`;
    try {
      await navigator.clipboard.writeText(text);
      setToast("已复制回话提示，可以直接粘贴发送给 Agent！");
    } catch {
      setToast("复制失败，请手动复制测验 ID：" + quiz.id);
    }
  };

  const copyQuizId = async () => {
    if (!quiz) return;
    try {
      await navigator.clipboard.writeText(quiz.id);
      setToast(`已复制测验 ID：${quiz.id}`);
    } catch {
      setToast(`测验 ID：${quiz.id}`);
    }
  };

  if (loading && !quiz) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && !quiz) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!quiz) return null;

  const isPending = quiz.status === "pending";
  const isSubmitted = quiz.status === "submitted";
  const isGraded = quiz.status === "graded";

  const answeredCount = isPending
    ? quiz.questions.filter((q) => isQuestionAnswered(drafts[q.id], q.images.length)).length
    : quiz.questions.length;
  const answerPct =
    quiz.questions.length > 0 ? Math.round((answeredCount / quiz.questions.length) * 100) : 0;

  return (
    <Stack spacing={3} sx={{ maxWidth: 860, mx: "auto", pb: 6 }}>
      {/* Focused Header */}
      <Box>
        <Button
          size="small"
          startIcon={<ArrowBackIcon fontSize="small" />}
          onClick={() => navigate("/quizzes")}
          sx={{ mb: 1, ml: -1, color: md3.onSurfaceVariant }}
        >
          测验中心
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
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap mb={0.75}>
              <Typography variant="h4">{quiz.title}</Typography>
              <QuizStatusChip status={quiz.status} />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {quiz.subject_title}
              {quiz.node_title ? ` · ${quiz.node_title}` : ""} · 共 {quiz.question_count} 题
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip title="点击复制测验 ID">
              <Chip
                size="small"
                icon={<ContentCopyIcon sx={{ fontSize: "14px !important" }} />}
                label={quiz.id}
                onClick={() => void copyQuizId()}
                sx={{
                  fontFamily: '"JetBrains Mono", monospace',
                  bgcolor: md3.surfaceContainerLow,
                  color: md3.onSurfaceVariant,
                }}
              />
            </Tooltip>
            {!isPending && (
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<RefreshIcon fontSize="small" />}
                onClick={loadQuiz}
              >
                刷新状态
              </Button>
            )}
          </Stack>
        </Box>

        {/* Live Completion Progress Bar for Pending Quiz */}
        {isPending && (
          <Box sx={{ mt: 2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.75 }}>
              <Typography variant="caption" color="text.secondary">
                作答进度
              </Typography>
              <Typography
                variant="caption"
                fontWeight={600}
                sx={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: "tabular-nums",
                  color: md3.primary,
                }}
              >
                {answeredCount} / {quiz.questions.length} 题
              </Typography>
            </Box>
            <LinearProgress variant="determinate" value={answerPct} sx={{ height: 5 }} />
          </Box>
        )}
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {quiz.instructions && (
        <Box
          sx={{
            p: 2.5,
            borderRadius: md3.shape.large,
            bgcolor: md3.surfaceContainer,
          }}
        >
          <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
            测验说明
          </Typography>
          <MarkdownView content={quiz.instructions} />
        </Box>
      )}

      {/* Submitted Banner with One-Click Copy for Agent */}
      {isSubmitted && (
        <Box
          sx={{
            p: 2.5,
            borderRadius: md3.shape.large,
            bgcolor: md3.warningContainer,
            color: md3.onWarningContainer,
          }}
        >
          <Stack spacing={1.5}>
            <Typography variant="subtitle1" sx={{ color: "inherit" }}>
              答卷已提交，等待 Agent 拉取批改
            </Typography>
            <Typography variant="body2" sx={{ color: alpha(md3.onWarningContainer, 0.88) }}>
              客观题已附初步正误参考；主观题、手写附图与最终 5 级掌握度评级需由 Agent 批改并写入 FSRS。
            </Typography>
            <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
              <Button
                variant="contained"
                startIcon={<ContentCopyIcon fontSize="small" />}
                onClick={() => void copyAgentPrompt()}
              >
                复制“通知 Agent 批改”指令
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                onClick={loadQuiz}
                sx={{
                  borderColor: alpha(md3.onWarningContainer, 0.45),
                  color: md3.onWarningContainer,
                }}
              >
                检查批改进度
              </Button>
            </Stack>
          </Stack>
        </Box>
      )}

      {/* Graded Overall Summary */}
      {isGraded && (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="subtitle1">
                Agent 综合评语与掌握度更新
              </Typography>
              {quiz.overall_feedback && <MarkdownView content={quiz.overall_feedback} />}

              {quiz.grading_outcomes && quiz.grading_outcomes.length > 0 && (
                <>
                  <Divider />
                  <Stack spacing={1.25}>
                    {quiz.grading_outcomes.map((o) => (
                      <Box
                        key={o.knowledge_point_id}
                        sx={{
                          p: 1.75,
                          borderRadius: md3.shape.medium,
                          bgcolor: md3.surfaceContainerLowest,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 1.25,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2">
                            {o.knowledge_point_title}
                          </Typography>
                          {o.notes && (
                            <Typography variant="caption" color="text.secondary">
                              {o.notes}
                            </Typography>
                          )}
                        </Box>
                        <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
                          <MasteryChip level={o.mastery_level} />
                          <Typography variant="caption" color="text.secondary">
                            下次复习 {new Date(o.scheduled_due).toLocaleDateString("zh-CN")}
                          </Typography>
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* Questions List */}
      <Stack spacing={2.5}>
        {quiz.questions.map((q) => {
          const draft = drafts[q.id] ?? { value: null, confidence: null, user_note: "" };
          const previewTab = previewTabs[q.id] ?? 0;

          return (
            <Card key={q.id}>
              <CardContent sx={{ p: { xs: 2, sm: 3 }, "&:last-child": { pb: { xs: 2, sm: 3 } } }}>
                <Stack spacing={2.25}>
                  {/* Question Header */}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 1,
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Chip
                        size="small"
                        label={`第 ${q.order_index} 题`}
                        sx={{
                          bgcolor: md3.primaryContainer,
                          color: md3.onPrimaryContainer,
                          fontWeight: 700,
                        }}
                      />
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        {QUESTION_TYPE_LABELS[q.question_type]}
                      </Typography>
                      {q.knowledge_points.map((kp) => (
                        <Typography
                          key={kp.id}
                          variant="caption"
                          sx={{
                            px: 1,
                            py: 0.25,
                            borderRadius: md3.shape.extraSmall,
                            bgcolor: md3.surfaceContainer,
                            color: md3.onSurfaceVariant,
                          }}
                        >
                          {kp.title}
                        </Typography>
                      ))}
                    </Stack>

                    {/* Status badges after submit/grade */}
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      {!isPending &&
                        q.answer?.objective_is_correct !== null &&
                        q.answer?.objective_is_correct !== undefined && (
                          <Chip
                            size="small"
                            icon={
                              q.answer.objective_is_correct ? (
                                <CheckCircleOutlineIcon />
                              ) : (
                                <HighlightOffIcon />
                              )
                            }
                            label={q.answer.objective_is_correct ? "客观预检：正确" : "客观预检：有误"}
                            sx={{
                              bgcolor: q.answer.objective_is_correct
                                ? md3.successContainer
                                : md3.errorContainer,
                              color: q.answer.objective_is_correct
                                ? md3.onSuccessContainer
                                : md3.onErrorContainer,
                            }}
                          />
                        )}
                      {isGraded && q.answer?.agent_verdict && (
                        <Chip
                          size="small"
                          label={`批改：${VERDICT_META[q.answer.agent_verdict].label}`}
                          sx={{
                            bgcolor:
                              q.answer.agent_verdict === "correct"
                                ? md3.successContainer
                                : q.answer.agent_verdict === "partial"
                                  ? md3.warningContainer
                                  : md3.errorContainer,
                            color:
                              q.answer.agent_verdict === "correct"
                                ? md3.onSuccessContainer
                                : q.answer.agent_verdict === "partial"
                                  ? md3.onWarningContainer
                                  : md3.onErrorContainer,
                            fontWeight: 600,
                          }}
                        />
                      )}
                    </Stack>
                  </Box>

                  {/* Question Prompt (clean elevated content block, no harsh border) */}
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: md3.shape.medium,
                      bgcolor: md3.surfaceContainerLowest,
                    }}
                  >
                    <MarkdownView content={q.prompt_markdown} />
                  </Box>

                  {/* Answer Input Area (Pending) OR Answer Review (Submitted / Graded) */}
                  {isPending ? (
                    <Stack spacing={2}>
                      {q.question_type === "single_choice" && q.options && (
                        <RadioGroup
                          value={typeof draft.value === "string" ? draft.value : ""}
                          onChange={(e) => updateDraft(q.id, { value: e.target.value })}
                          sx={{ gap: 1 }}
                        >
                          {q.options.map((opt) => {
                            const selected = draft.value === opt.key;
                            return (
                              <FormControlLabel
                                key={opt.key}
                                value={opt.key}
                                control={<Radio size="small" />}
                                label={
                                  <Box sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
                                    <Typography variant="body2" fontWeight={700}>
                                      {opt.key}.
                                    </Typography>
                                    <MarkdownView content={opt.text} />
                                  </Box>
                                }
                                sx={{
                                  m: 0,
                                  px: 1.75,
                                  py: 1,
                                  borderRadius: md3.shape.medium,
                                  border: `1.5px solid ${
                                    selected ? md3.primary : "transparent"
                                  }`,
                                  bgcolor: selected
                                    ? md3.primaryContainer
                                    : md3.surfaceContainerLowest,
                                  color: selected ? md3.onPrimaryContainer : md3.onSurface,
                                  transition: "background-color 140ms ease, border-color 140ms ease",
                                  "&:hover": {
                                    bgcolor: selected
                                      ? md3.primaryContainer
                                      : md3.surfaceContainer,
                                  },
                                }}
                              />
                            );
                          })}
                        </RadioGroup>
                      )}

                      {q.question_type === "multiple_choice" && q.options && (
                        <FormGroup sx={{ gap: 1 }}>
                          {q.options.map((opt) => {
                            const selectedArr = Array.isArray(draft.value) ? draft.value : [];
                            const checked = selectedArr.includes(opt.key);
                            return (
                              <FormControlLabel
                                key={opt.key}
                                control={
                                  <Checkbox
                                    size="small"
                                    checked={checked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...selectedArr, opt.key]
                                        : selectedArr.filter((k) => k !== opt.key);
                                      updateDraft(q.id, { value: next });
                                    }}
                                  />
                                }
                                label={
                                  <Box sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
                                    <Typography variant="body2" fontWeight={700}>
                                      {opt.key}.
                                    </Typography>
                                    <MarkdownView content={opt.text} />
                                  </Box>
                                }
                                sx={{
                                  m: 0,
                                  px: 1.75,
                                  py: 1,
                                  borderRadius: md3.shape.medium,
                                  border: `1.5px solid ${
                                    checked ? md3.primary : "transparent"
                                  }`,
                                  bgcolor: checked
                                    ? md3.primaryContainer
                                    : md3.surfaceContainerLowest,
                                  color: checked ? md3.onPrimaryContainer : md3.onSurface,
                                  transition: "background-color 140ms ease, border-color 140ms ease",
                                  "&:hover": {
                                    bgcolor: checked
                                      ? md3.primaryContainer
                                      : md3.surfaceContainer,
                                  },
                                }}
                              />
                            );
                          })}
                        </FormGroup>
                      )}

                      {q.question_type === "true_false" && (
                        <Box>
                          <ToggleButtonGroup
                            exclusive
                            value={
                              draft.value === true
                                ? "true"
                                : draft.value === false
                                  ? "false"
                                  : null
                            }
                            onChange={(_e, val) => {
                              if (val === "true") updateDraft(q.id, { value: true });
                              if (val === "false") updateDraft(q.id, { value: false });
                            }}
                          >
                            <ToggleButton value="true" sx={{ px: 3.5 }}>
                              正确 (True)
                            </ToggleButton>
                            <ToggleButton value="false" sx={{ px: 3.5 }}>
                              错误 (False)
                            </ToggleButton>
                          </ToggleButtonGroup>
                        </Box>
                      )}

                      {q.question_type === "fill_blank" && (
                        <TextField
                          fullWidth
                          size="small"
                          label="填写答案"
                          placeholder="多个空可用分号或逗号分隔"
                          value={typeof draft.value === "string" ? draft.value : ""}
                          onChange={(e) => updateDraft(q.id, { value: e.target.value })}
                        />
                      )}

                      {(q.question_type === "short_answer" || q.question_type === "code") && (
                        <Box>
                          {q.question_type === "short_answer" && (
                            <Tabs
                              value={previewTab}
                              onChange={(_e, v) =>
                                setPreviewTabs((p) => ({ ...p, [q.id]: v }))
                              }
                              sx={{ mb: 1.25, borderBottom: `1px solid ${md3.outlineVariant}` }}
                            >
                              <Tab label="编辑作答（支持 Markdown / LaTeX）" />
                              <Tab label="预览" />
                            </Tabs>
                          )}

                          {q.question_type === "short_answer" && previewTab === 1 ? (
                            <Box
                              sx={{
                                minHeight: 120,
                                p: 2,
                                borderRadius: md3.shape.medium,
                                bgcolor: md3.surfaceContainerLowest,
                              }}
                            >
                              <MarkdownView
                                content={
                                  typeof draft.value === "string" && draft.value.trim()
                                    ? draft.value
                                    : "*（尚未输入文字内容）*"
                                }
                              />
                            </Box>
                          ) : (
                            <TextField
                              fullWidth
                              multiline
                              minRows={q.question_type === "code" ? 6 : 4}
                              placeholder={
                                q.question_type === "code"
                                  ? "在此编写代码..."
                                  : "在此写出解答或推导步骤（也可在下方直接上传草稿拍照）"
                              }
                              value={typeof draft.value === "string" ? draft.value : ""}
                              onChange={(e) => updateDraft(q.id, { value: e.target.value })}
                              slotProps={{
                                htmlInput: {
                                  style:
                                    q.question_type === "code"
                                      ? {
                                          fontFamily: '"JetBrains Mono", monospace',
                                          fontSize: "0.88rem",
                                        }
                                      : undefined,
                                },
                              }}
                            />
                          )}
                        </Box>
                      )}

                      {/* Handwritten / Screenshot Image Uploader */}
                      <ImageUploader
                        quizId={quiz.id}
                        questionId={q.id}
                        images={q.images}
                        onChanged={(imgs) => handleImagesChanged(q.id, imgs)}
                      />

                      {/* Confidence & User Note Footer */}
                      <Divider sx={{ opacity: 0.6 }} />
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={1.5}
                        alignItems={{ md: "center" }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
                          <Typography variant="caption" color="text.secondary" fontWeight={500}>
                            作答信心
                          </Typography>
                          <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={draft.confidence}
                            onChange={(_e, val) =>
                              updateDraft(q.id, {
                                confidence: (val as ConfidenceLevel | null) ?? null,
                              })
                            }
                          >
                            {CONFIDENCE_LEVELS.map((lvl) => (
                              <ToggleButton key={lvl} value={lvl} sx={{ px: 1.5, py: 0.4 }}>
                                {CONFIDENCE_META[lvl].label}
                              </ToggleButton>
                            ))}
                          </ToggleButtonGroup>
                        </Box>

                        <TextField
                          size="small"
                          fullWidth
                          placeholder="可选备注（如：某一步不太确定，帮 Agent 更精准评级）"
                          value={draft.user_note}
                          onChange={(e) => updateDraft(q.id, { user_note: e.target.value })}
                        />
                      </Stack>
                    </Stack>
                  ) : (
                    /* Submitted or Graded Review View */
                    <Stack spacing={1.5}>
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
                            alignItems: "center",
                            mb: 0.75,
                          }}
                        >
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            你的作答
                          </Typography>
                          {q.answer?.confidence && (
                            <Chip
                              size="small"
                              variant="outlined"
                              label={`信心：${CONFIDENCE_META[q.answer.confidence].label}`}
                            />
                          )}
                        </Box>
                        <MarkdownView content={formatAnswerForDisplay(q, q.answer?.value)} />
                        {q.answer?.user_note && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: "block", mt: 1 }}
                          >
                            我的备注：{q.answer.user_note}
                          </Typography>
                        )}
                      </Box>

                      <ImageUploader
                        quizId={quiz.id}
                        questionId={q.id}
                        images={q.images}
                        readOnly
                      />

                      {isGraded && q.answer?.agent_feedback && (
                        <Box
                          sx={{
                            p: 2,
                            borderRadius: md3.shape.medium,
                            bgcolor: md3.primaryContainer,
                            color: md3.onPrimaryContainer,
                          }}
                        >
                          <Typography variant="caption" fontWeight={700} display="block" mb={0.75}>
                            Agent 批改评语
                          </Typography>
                          <MarkdownView content={q.answer.agent_feedback} />
                        </Box>
                      )}

                      {isGraded &&
                        q.reference_answer !== undefined &&
                        q.reference_answer !== null && (
                          <Box
                            sx={{
                              p: 2,
                              borderRadius: md3.shape.medium,
                              bgcolor: md3.surfaceContainer,
                            }}
                          >
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              fontWeight={700}
                              display="block"
                              mb={0.75}
                            >
                              参考答案 / 评分要点
                            </Typography>
                            <MarkdownView
                              content={formatAnswerForDisplay(q, q.reference_answer)}
                            />
                          </Box>
                        )}
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Stack>

      {/* Bottom Submit Action Bar */}
      {isPending && (
        <Box
          sx={{
            p: 2.5,
            borderRadius: md3.shape.large,
            bgcolor: md3.surfaceContainer,
            display: "flex",
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", sm: "center" },
            flexDirection: { xs: "column", sm: "row" },
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="subtitle2">
              已作答 {answeredCount} / {quiz.questions.length} 题
            </Typography>
            <Typography variant="caption" color="text.secondary">
              草稿自动保存在本地浏览器，提交后锁定答卷等待 Agent 批改
            </Typography>
          </Box>
          <Button
            variant="contained"
            size="large"
            startIcon={
              submitting ? (
                <CircularProgress size={18} color="inherit" />
              ) : (
                <SendOutlinedIcon fontSize="small" />
              )
            }
            disabled={submitting}
            onClick={() => void handleSubmit()}
            sx={{ flexShrink: 0 }}
          >
            提交答卷
          </Button>
        </Box>
      )}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Stack>
  );
}
