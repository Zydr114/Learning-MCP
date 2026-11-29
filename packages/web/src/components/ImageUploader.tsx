import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type QuizAnswerImage,
} from "@learning-mcp/shared";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { type ClipboardEvent, type DragEvent, useRef, useState } from "react";
import { api } from "../api/client";

interface ImageUploaderProps {
  quizId: string;
  questionId: string;
  images: QuizAnswerImage[];
  readOnly?: boolean;
  onChanged?: (nextImages: QuizAnswerImage[]) => void;
}

export function ImageUploader({
  quizId,
  questionId,
  images,
  readOnly = false,
  onChanged,
}: ImageUploaderProps) {
  const { md3 } = useTheme();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const uploadFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;

    setError(null);
    setUploading(true);
    let current = [...images];
    try {
      for (const file of fileArr) {
        if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
          throw new Error(`不支持的图片格式：${file.type || file.name}（仅支持 PNG/JPEG/WebP/GIF）`);
        }
        if (file.size > MAX_IMAGE_SIZE_BYTES) {
          throw new Error(`图片 ${file.name} 超过 10MB 大小限制`);
        }
        const saved = await api.uploadQuizImage(quizId, questionId, file);
        current = [...current, saved];
        onChanged?.(current);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async (imageId: string) => {
    setError(null);
    try {
      await api.deleteQuizImage(quizId, imageId);
      onChanged?.(images.filter((i) => i.id !== imageId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除图片失败");
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const pastedImages: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) pastedImages.push(f);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      void uploadFiles(pastedImages);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (readOnly) return;
    if (e.dataTransfer.files.length > 0) {
      void uploadFiles(e.dataTransfer.files);
    }
  };

  if (readOnly && images.length === 0) {
    return null;
  }

  return (
    <Box onPaste={handlePaste}>
      {!readOnly && (
        <Box
          tabIndex={0}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          sx={{
            p: 1.5,
            borderRadius: 3,
            border: `1.5px dashed ${dragActive ? md3.primary : md3.outlineVariant}`,
            bgcolor: dragActive ? md3.primaryContainer : md3.surfaceContainerLow,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            outline: "none",
            "&:focus": {
              borderColor: md3.primary,
            },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <AddPhotoAlternateOutlinedIcon fontSize="small" color="primary" />
            <Typography variant="caption" color="text.secondary">
              可附加手写推导/草稿拍照或截图（支持点击选择、拖拽或点此框后 Ctrl+V 粘贴）
            </Typography>
          </Box>

          <Box>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) {
                  void uploadFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />
            <Button
              size="small"
              variant="outlined"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? <CircularProgress size={16} /> : "上传图片"}
            </Button>
          </Box>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}

      {images.length > 0 && (
        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
          {images.map((img) => (
            <Box
              key={img.id}
              sx={{
                position: "relative",
                width: 120,
                borderRadius: 2.5,
                overflow: "hidden",
                border: `1px solid ${md3.outlineVariant}`,
                bgcolor: md3.surfaceContainerLowest,
              }}
            >
              <Box
                component="img"
                src={img.url}
                alt={img.original_name}
                onClick={() => setPreviewUrl(img.url)}
                sx={{
                  width: "100%",
                  height: 88,
                  objectFit: "cover",
                  display: "block",
                  cursor: "pointer",
                }}
              />
              <Typography
                variant="caption"
                noWrap
                sx={{ display: "block", px: 0.75, py: 0.4, fontSize: "0.7rem" }}
              >
                {img.original_name}
              </Typography>
              {!readOnly && (
                <IconButton
                  size="small"
                  aria-label="删除图片"
                  onClick={() => void handleRemove(img.id)}
                  sx={{
                    position: "absolute",
                    top: 4,
                    right: 4,
                    bgcolor: md3.surfaceContainerLowest,
                    border: `1px solid ${md3.outlineVariant}`,
                    p: 0.35,
                    "&:hover": { bgcolor: md3.errorContainer },
                  }}
                >
                  <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                </IconButton>
              )}
            </Box>
          ))}
        </Stack>
      )}

      <Dialog open={Boolean(previewUrl)} onClose={() => setPreviewUrl(null)} maxWidth="md">
        <Box sx={{ display: "flex", justifyContent: "flex-end", p: 1 }}>
          <IconButton onClick={() => setPreviewUrl(null)} aria-label="关闭预览">
            <CloseIcon />
          </IconButton>
        </Box>
        <DialogContent sx={{ pt: 0 }}>
          {previewUrl && (
            <Box
              component="img"
              src={previewUrl}
              alt="草稿预览"
              sx={{ maxWidth: "100%", maxHeight: "75vh", display: "block", borderRadius: 2 }}
            />
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
