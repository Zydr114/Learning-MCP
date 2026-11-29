export const EVALUATED_MASTERY_LEVELS = [
  "unfamiliar",
  "aware",
  "familiar",
  "mastered",
  "expert",
] as const;

export type EvaluatedMasteryLevel = (typeof EVALUATED_MASTERY_LEVELS)[number];

export const MASTERY_LEVELS = ["unlearned", ...EVALUATED_MASTERY_LEVELS] as const;

export type MasteryLevel = (typeof MASTERY_LEVELS)[number];

export const MASTERY_META: Record<
  MasteryLevel,
  {
    label: string;
    score: number; // -1 for unlearned, 0..4 for evaluated
    description: string;
  }
> = {
  unlearned: {
    label: "未学习",
    score: -1,
    description: "尚未开始学习或评估",
  },
  unfamiliar: {
    label: "完全不熟悉",
    score: 0,
    description: "无法回忆核心概念，存在根本性误解或空白",
  },
  aware: {
    label: "了解",
    score: 1,
    description: "对概念仅有印象，只能识别但无法复述或独立应用",
  },
  familiar: {
    label: "熟悉",
    score: 2,
    description: "能理解并在提示或缓慢思考下完成，但仍有疏漏或不够自信",
  },
  mastered: {
    label: "掌握",
    score: 3,
    description: "能独立、准确地解释原理并正确应用解决标准问题",
  },
  expert: {
    label: "完全掌握",
    score: 4,
    description: "概念透彻、迅速准确，能融会贯通处理变式与边界情况",
  },
};

export function meetsMasteryThreshold(
  level: MasteryLevel,
  threshold: MasteryThreshold,
): boolean {
  return MASTERY_META[level].score >= MASTERY_META[threshold].score;
}

export const MASTERY_THRESHOLDS = ["familiar", "mastered"] as const;
export type MasteryThreshold = (typeof MASTERY_THRESHOLDS)[number];

export const SUBJECT_STATUSES = ["active", "completed", "archived"] as const;
export type SubjectStatus = (typeof SUBJECT_STATUSES)[number];

export const NODE_STATUSES = ["locked", "available", "in_progress", "completed"] as const;
export type NodeStatus = (typeof NODE_STATUSES)[number];

export const FORGETTING_STATUSES = [
  "unlearned",
  "critical",
  "due",
  "upcoming",
  "fresh",
] as const;
export type ForgettingStatus = (typeof FORGETTING_STATUSES)[number];

export const FORGETTING_META: Record<
  ForgettingStatus,
  { label: string; priority: number }
> = {
  critical: { label: "遗忘预警", priority: 0 },
  due: { label: "待复习", priority: 1 },
  upcoming: { label: "近期到期", priority: 2 },
  fresh: { label: "记忆稳固", priority: 3 },
  unlearned: { label: "未学习", priority: 4 },
};

export const MATERIAL_TYPES = [
  "book",
  "ppt",
  "pdf",
  "web",
  "note",
  "video",
  "other",
] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];

export const QUIZ_TYPES = ["node_assessment", "review", "diagnostic"] as const;
export type QuizType = (typeof QUIZ_TYPES)[number];

export const QUIZ_STATUSES = ["pending", "submitted", "graded"] as const;
export type QuizStatus = (typeof QUIZ_STATUSES)[number];

export const QUESTION_TYPES = [
  "single_choice",
  "multiple_choice",
  "true_false",
  "fill_blank",
  "short_answer",
  "code",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const CONFIDENCE_LEVELS = ["confident", "unsure", "guessed"] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const CONFIDENCE_META: Record<ConfidenceLevel, { label: string }> = {
  confident: { label: "很有把握" },
  unsure: { label: "不太确定" },
  guessed: { label: "蒙的" },
};

export const AGENT_VERDICTS = ["correct", "partial", "incorrect"] as const;
export type AgentVerdict = (typeof AGENT_VERDICTS)[number];

export const FSRS_STATES = ["New", "Learning", "Review", "Relearning"] as const;
export type FsrsStateName = (typeof FSRS_STATES)[number];

export const FSRS_RATINGS = ["Again", "Hard", "Good", "Easy"] as const;
export type FsrsRatingName = (typeof FSRS_RATINGS)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB
