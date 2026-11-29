import type { ExtraPreference, MasteryThreshold } from "@learning-mcp/shared";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { api } from "../api/client";

export function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("zh-CN");
  const [dailyReviewLimit, setDailyReviewLimit] = useState(30);
  const [defaultThreshold, setDefaultThreshold] = useState<MasteryThreshold>("familiar");
  const [backgroundSummary, setBackgroundSummary] = useState("");
  const [explanationStyle, setExplanationStyle] = useState("");
  const [extraPrefs, setExtraPrefs] = useState<ExtraPreference[]>([]);

  useEffect(() => {
    setLoading(true);
    api
      .getProfile()
      .then((p) => {
        setDisplayName(p.display_name);
        setPreferredLanguage(p.preferred_language);
        setDailyReviewLimit(p.daily_review_limit);
        setDefaultThreshold(p.default_mastery_threshold);
        setBackgroundSummary(p.background_summary);
        setExplanationStyle(p.explanation_style);
        setExtraPrefs(p.extra_preferences);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载画像失败"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const cleanedExtras = extraPrefs
        .map((e) => ({ key: e.key.trim(), value: e.value.trim() }))
        .filter((e) => e.key.length > 0 && e.value.length > 0);
      const updated = await api.updateProfile({
        display_name: displayName.trim() || "学习者",
        preferred_language: preferredLanguage.trim() || "zh-CN",
        daily_review_limit: Math.max(1, Math.min(500, Number(dailyReviewLimit) || 30)),
        default_mastery_threshold: defaultThreshold,
        background_summary: backgroundSummary,
        explanation_style: explanationStyle,
        extra_preferences: cleanedExtras,
      });
      setExtraPrefs(updated.extra_preferences);
      setToast("学习者画像与偏好已保存，所有接入的 Agent 将立即读取最新配置。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <Box>
        <Typography variant="h5">学习者画像与偏好</Typography>
        <Typography variant="body2" color="text.secondary">
          这里保存的信息会作为所有接入 Agent 的通用个人名片，避免每次换工具都重复介绍自己的背景和习惯
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      <Card>
        <CardContent>
          <Stack spacing={2.5}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="称呼 / 昵称"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="偏好教学语言"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  type="number"
                  label="每日复习队列默认展示上限"
                  value={dailyReviewLimit}
                  onChange={(e) => setDailyReviewLimit(Number(e.target.value))}
                  slotProps={{ htmlInput: { min: 1, max: 500 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel>新建科目默认节点通关门槛</InputLabel>
                  <Select
                    label="新建科目默认节点通关门槛"
                    value={defaultThreshold}
                    onChange={(e) => setDefaultThreshold(e.target.value as MasteryThreshold)}
                  >
                    <MenuItem value="familiar">全部知识点 ≥ 熟悉 (推荐)</MenuItem>
                    <MenuItem value="mastered">全部知识点 ≥ 掌握 (更严格)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <TextField
              fullWidth
              multiline
              minRows={3}
              label="个人知识背景摘要"
              placeholder="例如：本科计算机专业，熟悉 Python/TypeScript，具备基础线性代数与概率论知识..."
              value={backgroundSummary}
              onChange={(e) => setBackgroundSummary(e.target.value)}
            />

            <TextField
              fullWidth
              multiline
              minRows={3}
              label="讲解风格与教学偏好"
              placeholder="例如：先给直觉和动机再给严格定义，喜欢结合反例与工程代码理解..."
              value={explanationStyle}
              onChange={(e) => setExplanationStyle(e.target.value)}
            />

            <Divider />

            <Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
                <Typography variant="subtitle2">自定义扩展偏好条目</Typography>
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => setExtraPrefs((p) => [...p, { key: "", value: "" }])}
                >
                  新增条目
                </Button>
              </Box>

              {extraPrefs.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  暂无自定义条目。你可以添加如“每日可用学习时长”“出题偏好”等，Agent 在对话中也能自动帮你补充。
                </Typography>
              ) : (
                <Stack spacing={1.25}>
                  {extraPrefs.map((pref, idx) => (
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} key={idx} alignItems="center">
                      <TextField
                        size="small"
                        label="偏好项"
                        value={pref.key}
                        onChange={(e) =>
                          setExtraPrefs((list) =>
                            list.map((item, i) =>
                              i === idx ? { ...item, key: e.target.value } : item,
                            ),
                          )
                        }
                        sx={{ width: { xs: "100%", sm: 220 } }}
                      />
                      <TextField
                        size="small"
                        fullWidth
                        label="内容"
                        value={pref.value}
                        onChange={(e) =>
                          setExtraPrefs((list) =>
                            list.map((item, i) =>
                              i === idx ? { ...item, value: e.target.value } : item,
                            ),
                          )
                        }
                      />
                      <IconButton
                        aria-label="删除偏好条目"
                        onClick={() =>
                          setExtraPrefs((list) => list.filter((_, i) => i !== idx))
                        }
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>

            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveOutlinedIcon />}
                disabled={saving}
                onClick={() => void handleSave()}
              >
                保存配置
              </Button>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Stack>
  );
}
