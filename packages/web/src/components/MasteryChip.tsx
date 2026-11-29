import {
  FORGETTING_META,
  type ForgettingStatus,
  MASTERY_META,
  type MasteryLevel,
  type NodeStatus,
  type QuizStatus,
  type SubjectStatus,
} from "@learning-mcp/shared";
import CheckIcon from "@mui/icons-material/Check";
import { Chip } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";

export function Md3FilterChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  const { md3 } = useTheme();
  return (
    <Chip
      label={label}
      clickable
      onClick={onClick}
      icon={selected ? <CheckIcon sx={{ fontSize: "16px !important" }} /> : undefined}
      sx={{
        height: 32,
        borderRadius: md3.shape.small,
        px: selected ? 0.5 : 0.75,
        fontSize: "0.8125rem",
        fontWeight: selected ? 600 : 500,
        bgcolor: selected ? md3.secondaryContainer : "transparent",
        color: selected ? md3.onSecondaryContainer : md3.onSurfaceVariant,
        border: selected ? "1px solid transparent" : `1px solid ${md3.outline}`,
        "& .MuiChip-icon": {
          color: md3.onSecondaryContainer,
          ml: 0.75,
          mr: -0.25,
        },
        "&:hover": {
          bgcolor: selected
            ? md3.secondaryContainer
            : alpha(md3.onSurface, 0.08),
          backgroundImage: selected
            ? `linear-gradient(${alpha(md3.onSecondaryContainer, 0.08)}, ${alpha(md3.onSecondaryContainer, 0.08)})`
            : "none",
        },
      }}
    />
  );
}

export function MasteryChip({
  level,
  size = "small",
}: {
  level: MasteryLevel;
  size?: "small" | "medium";
}) {
  const { md3 } = useTheme();
  const paletteMap: Record<MasteryLevel, { bg: string; fg: string }> = {
    unlearned: { bg: md3.neutralContainer, fg: md3.onNeutralContainer },
    unfamiliar: { bg: md3.errorContainer, fg: md3.onErrorContainer },
    aware: { bg: md3.warningContainer, fg: md3.onWarningContainer },
    familiar: { bg: md3.primaryContainer, fg: md3.onPrimaryContainer },
    mastered: { bg: md3.successContainer, fg: md3.onSuccessContainer },
    expert: { bg: md3.tertiaryContainer, fg: md3.onTertiaryContainer },
  };
  const colors = paletteMap[level];

  return (
    <Chip
      size={size}
      label={MASTERY_META[level].label}
      sx={{
        borderRadius: md3.shape.small,
        bgcolor: colors.bg,
        color: colors.fg,
        fontWeight: 600,
      }}
    />
  );
}

export function ForgettingChip({
  status,
  size = "small",
}: {
  status: ForgettingStatus;
  size?: "small" | "medium";
}) {
  const { md3 } = useTheme();
  const paletteMap: Record<ForgettingStatus, { bg: string; fg: string }> = {
    critical: { bg: md3.errorContainer, fg: md3.onErrorContainer },
    due: { bg: md3.warningContainer, fg: md3.onWarningContainer },
    upcoming: { bg: md3.secondaryContainer, fg: md3.onSecondaryContainer },
    fresh: { bg: md3.successContainer, fg: md3.onSuccessContainer },
    unlearned: { bg: md3.neutralContainer, fg: md3.onNeutralContainer },
  };
  const colors = paletteMap[status];

  return (
    <Chip
      size={size}
      label={FORGETTING_META[status].label}
      sx={{
        borderRadius: md3.shape.small,
        bgcolor: colors.bg,
        color: colors.fg,
        fontWeight: 600,
      }}
    />
  );
}

export function NodeStatusChip({ status }: { status: NodeStatus }) {
  const { md3 } = useTheme();
  const map: Record<NodeStatus, { label: string; bg: string; fg: string }> = {
    locked: { label: "未解锁", bg: md3.neutralContainer, fg: md3.onNeutralContainer },
    available: { label: "可学习", bg: md3.secondaryContainer, fg: md3.onSecondaryContainer },
    in_progress: { label: "学习中", bg: md3.primaryContainer, fg: md3.onPrimaryContainer },
    completed: { label: "已完成", bg: md3.successContainer, fg: md3.onSuccessContainer },
  };
  const item = map[status];
  return (
    <Chip
      size="small"
      label={item.label}
      sx={{
        borderRadius: md3.shape.small,
        bgcolor: item.bg,
        color: item.fg,
        fontWeight: 600,
      }}
    />
  );
}

export function SubjectStatusChip({ status }: { status: SubjectStatus }) {
  const { md3 } = useTheme();
  const map: Record<SubjectStatus, { label: string; bg: string; fg: string }> = {
    active: { label: "学习中", bg: md3.primaryContainer, fg: md3.onPrimaryContainer },
    completed: { label: "已完结", bg: md3.successContainer, fg: md3.onSuccessContainer },
    archived: { label: "已归档", bg: md3.neutralContainer, fg: md3.onNeutralContainer },
  };
  const item = map[status];
  return (
    <Chip
      size="small"
      label={item.label}
      sx={{
        borderRadius: md3.shape.small,
        bgcolor: item.bg,
        color: item.fg,
        fontWeight: 600,
      }}
    />
  );
}

export function QuizStatusChip({ status }: { status: QuizStatus }) {
  const { md3 } = useTheme();
  const map: Record<QuizStatus, { label: string; bg: string; fg: string }> = {
    pending: { label: "待作答", bg: md3.primaryContainer, fg: md3.onPrimaryContainer },
    submitted: { label: "待 Agent 批改", bg: md3.warningContainer, fg: md3.onWarningContainer },
    graded: { label: "已批改", bg: md3.successContainer, fg: md3.onSuccessContainer },
  };
  const item = map[status];
  return (
    <Chip
      size="small"
      label={item.label}
      sx={{
        borderRadius: md3.shape.small,
        bgcolor: item.bg,
        color: item.fg,
        fontWeight: 600,
      }}
    />
  );
}
