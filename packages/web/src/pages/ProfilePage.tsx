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
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { api } from "../api/client";

export function ProfilePage() {
  const { md3 } = useTheme();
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
      <Box sx={{ display: "flex", justifyContent: "center", py: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 820, mx: "auto" }}>
      <Box>
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          学习者画像与偏好
        </Typography>
        <Typography variant="body2" color="text.secondary">
          跨 Agent 共享的个人学习名片，切换任意工具都无需重复说明你的背景与偏好
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {/* Section 1: Basic Settings */}
      <Card>
        <CardContent>
          <Typography variant="subtitle1" sx={{ mb: 0.5 }}>
            基础信息与默认策略
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2.5 }}>
            影响复习队列默认容量与新建科目的节点通关标准
          </Typography>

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
                label="每日复习队列展示上限"
                value={dailyReviewLimit}
                onChange={(e) => setDailyReviewLimit(Number(e.target.value))}
                slotProps={{ htmlInput: { min: 1, max: 500 } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>新建科目默认通关门槛</InputLabel>
                <Select
                  label="新建科目默认通关门槛"
                  value={defaultThreshold}
                  onChange={(e) => setDefaultThreshold(e.target.value as MasteryThreshold)}
                >
                  <MenuItem value="familiar">全部知识点 ≥ 熟悉（推荐）</MenuItem>
                  <MenuItem value="mastered">全部知识点 ≥ 掌握（严格）</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Section 2: Learning Context */}
      <Card>
        <CardContent>
          <Typography variant="subtitle1" sx={{ mb: 0.5 }}>
            知识背景与教学风格
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2.5 }}>
            Agent 在规划知识图谱、讲解概念和出题时会主动参考这里的说明
          </Typography>

          <Stack spacing={2.25}>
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
          </Stack>
        </CardContent>
      </Card>

      {/* Section 3: Extra Key-Value Preferences */}
      <Card>
        <CardContent>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 1.5,
              mb: 2,
            }}
          >
            <Box>
              <Typography variant="subtitle1">自定义扩展偏好</Typography>
              <Typography variant="caption" color="text.secondary">
                可补充如“每日学习时长”“出题偏好”等，Agent 在对话中也能自动维护
              </Typography>
            </Box>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => setExtraPrefs((p) => [...p, { key: "", value: "" }])}
              sx={{ flexShrink: 0 }}
            >
              新增条目
            </Button>
          </Box>

          {extraPrefs.length === 0 ? (
            <Box
              sx={{
                py: 3,
                px: 2,
                textAlign: "center",
                borderRadius: md3.shape.medium,
                bgcolor: md3.surfaceContainer,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                暂无自定义扩展条目，点击右上角“新增条目”添加。
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.25}>
              {extraPrefs.map((pref, idx) => (
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.25}
                  key={idx}
                  alignItems={{ sm: "center" }}
                >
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
                    sx={{
                      alignSelf: { xs: "flex-end", sm: "center" },
                      "&:hover": {
                        bgcolor: md3.errorContainer,
                        color: md3.onErrorContainer,
                      },
                    }}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* Bottom Save Action Bar */}
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button
          variant="contained"
          size="large"
          startIcon={
            saving ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <SaveOutlinedIcon fontSize="small" />
            )
          }
          disabled={saving}
          onClick={() => void handleSave()}
        >
          保存配置
        </Button>
      </Box>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Stack>
  );
}
