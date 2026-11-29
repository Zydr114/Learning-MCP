import { z } from "zod";
import {
  AGENT_VERDICTS,
  CONFIDENCE_LEVELS,
  EVALUATED_MASTERY_LEVELS,
  FORGETTING_STATUSES,
  FSRS_RATINGS,
  FSRS_STATES,
  MASTERY_LEVELS,
  MASTERY_THRESHOLDS,
  MATERIAL_TYPES,
  NODE_STATUSES,
  QUESTION_TYPES,
  QUIZ_STATUSES,
  QUIZ_TYPES,
  SUBJECT_STATUSES,
} from "./constants.js";

// --- Enum Schemas ---

export const evaluatedMasteryLevelSchema = z.enum(EVALUATED_MASTERY_LEVELS);
export const masteryLevelSchema = z.enum(MASTERY_LEVELS);
export const masteryThresholdSchema = z.enum(MASTERY_THRESHOLDS);
export const subjectStatusSchema = z.enum(SUBJECT_STATUSES);
export const nodeStatusSchema = z.enum(NODE_STATUSES);
export const forgettingStatusSchema = z.enum(FORGETTING_STATUSES);
export const materialTypeSchema = z.enum(MATERIAL_TYPES);
export const quizTypeSchema = z.enum(QUIZ_TYPES);
export const quizStatusSchema = z.enum(QUIZ_STATUSES);
export const questionTypeSchema = z.enum(QUESTION_TYPES);
export const confidenceLevelSchema = z.enum(CONFIDENCE_LEVELS);
export const agentVerdictSchema = z.enum(AGENT_VERDICTS);
export const fsrsStateSchema = z.enum(FSRS_STATES);
export const fsrsRatingSchema = z.enum(FSRS_RATINGS);

// --- Learner Profile ---

export const extraPreferenceSchema = z.object({
  key: z.string().min(1).max(80),
  value: z.string().min(1).max(1000),
});

export type ExtraPreference = z.infer<typeof extraPreferenceSchema>;

export const learnerProfileSchema = z.object({
  display_name: z.string().min(1).max(100),
  background_summary: z.string().max(4000),
  explanation_style: z.string().max(1000),
  preferred_language: z.string().min(1).max(40),
  daily_review_limit: z.number().int().min(1).max(500),
  default_mastery_threshold: masteryThresholdSchema,
  extra_preferences: z.array(extraPreferenceSchema),
  updated_at: z.string(),
});

export type LearnerProfile = z.infer<typeof learnerProfileSchema>;

export const updateLearnerProfileInputSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  background_summary: z.string().max(4000).optional(),
  explanation_style: z.string().max(1000).optional(),
  preferred_language: z.string().min(1).max(40).optional(),
  daily_review_limit: z.number().int().min(1).max(500).optional(),
  default_mastery_threshold: masteryThresholdSchema.optional(),
  extra_preferences: z.array(extraPreferenceSchema).optional(),
});

export type UpdateLearnerProfileInput = z.infer<typeof updateLearnerProfileInputSchema>;

// --- Source Material ---

export const sourceMaterialInputSchema = z.object({
  title: z.string().min(1).max(200),
  material_type: materialTypeSchema,
  location: z.string().max(2000).default(""),
  chapter_ref: z.string().max(200).default(""),
  summary: z.string().max(2000).default(""),
  node_key: z.string().min(1).max(100).optional(),
});

export type SourceMaterialInput = z.infer<typeof sourceMaterialInputSchema>;

export interface SourceMaterial {
  id: string;
  subject_id: string;
  node_id: string | null;
  title: string;
  material_type: z.infer<typeof materialTypeSchema>;
  location: string;
  chapter_ref: string;
  summary: string;
  created_at: string;
}

// --- Knowledge Point ---

export const knowledgePointInputSchema = z.object({
  title: z.string().min(1).max(200),
  summary: z.string().max(2000).default(""),
  tags: z.array(z.string().min(1).max(60)).default([]),
});

export type KnowledgePointInput = z.infer<typeof knowledgePointInputSchema>;

export interface FsrsSnapshot {
  state: z.infer<typeof fsrsStateSchema>;
  due: string | null;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  last_review: string | null;
  retrievability: number; // 0..1 live computed
  overdue_days: number; // >0 if past due
  forgetting_status: z.infer<typeof forgettingStatusSchema>;
}

export interface KnowledgePoint {
  id: string;
  subject_id: string;
  node_id: string;
  title: string;
  summary: string;
  tags: string[];
  mastery_level: z.infer<typeof masteryLevelSchema>;
  fsrs: FsrsSnapshot;
  created_at: string;
  updated_at: string;
}

export interface ReviewLog {
  id: string;
  knowledge_point_id: string;
  quiz_id: string | null;
  mastery_level: z.infer<typeof evaluatedMasteryLevelSchema>;
  fsrs_rating: z.infer<typeof fsrsRatingSchema>;
  retrievability_before: number;
  stability_after: number;
  difficulty_after: number;
  scheduled_due: string;
  notes: string;
  reviewed_at: string;
}

// --- DAG Node & Subject ---

export const createNodeInputSchema = z.object({
  key: z.string().min(1).max(100),
  title: z.string().min(1).max(200),
  description: z.string().max(3000).default(""),
  learning_objectives: z.array(z.string().min(1).max(400)).default([]),
  estimated_minutes: z.number().int().min(5).max(1000).default(45),
  prerequisites: z.array(z.string().min(1).max(100)).default([]),
  knowledge_points: z.array(knowledgePointInputSchema).min(1),
});

export type CreateNodeInput = z.infer<typeof createNodeInputSchema>;

export const createSubjectInputSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000).default(""),
  category: z.string().max(100).default("通用"),
  mastery_threshold: masteryThresholdSchema.optional(),
  tags: z.array(z.string().min(1).max(60)).default([]),
  materials: z.array(sourceMaterialInputSchema).default([]),
  nodes: z.array(createNodeInputSchema).min(1),
});

export type CreateSubjectInput = z.infer<typeof createSubjectInputSchema>;

export const updateSubjectInputSchema = z.object({
  subject_id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(4000).optional(),
  category: z.string().max(100).optional(),
  status: subjectStatusSchema.optional(),
  mastery_threshold: masteryThresholdSchema.optional(),
  tags: z.array(z.string().min(1).max(60)).optional(),
  add_materials: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        material_type: materialTypeSchema,
        location: z.string().max(2000).default(""),
        chapter_ref: z.string().max(200).default(""),
        summary: z.string().max(2000).default(""),
        node_id: z.string().min(1).optional(),
      }),
    )
    .optional(),
  remove_material_ids: z.array(z.string().min(1)).optional(),
});

export type UpdateSubjectInput = z.infer<typeof updateSubjectInputSchema>;

export const mutateSubjectDagInputSchema = z.object({
  subject_id: z.string().min(1),
  add_nodes: z
    .array(
      z.object({
        key: z.string().min(1).max(100),
        title: z.string().min(1).max(200),
        description: z.string().max(3000).default(""),
        learning_objectives: z.array(z.string().min(1).max(400)).default([]),
        estimated_minutes: z.number().int().min(5).max(1000).default(45),
        prerequisites: z.array(z.string().min(1).max(100)).default([]),
        knowledge_points: z.array(knowledgePointInputSchema).min(1),
      }),
    )
    .default([]),
  update_nodes: z
    .array(
      z.object({
        node_id: z.string().min(1),
        title: z.string().min(1).max(200).optional(),
        description: z.string().max(3000).optional(),
        learning_objectives: z.array(z.string().min(1).max(400)).optional(),
        estimated_minutes: z.number().int().min(5).max(1000).optional(),
      }),
    )
    .default([]),
  remove_node_ids: z.array(z.string().min(1)).default([]),
  add_edges: z
    .array(
      z.object({
        from_node_id: z.string().min(1),
        to_node_id: z.string().min(1),
      }),
    )
    .default([]),
  remove_edges: z
    .array(
      z.object({
        from_node_id: z.string().min(1),
        to_node_id: z.string().min(1),
      }),
    )
    .default([]),
  add_knowledge_points: z
    .array(
      z.object({
        node_id: z.string().min(1),
        title: z.string().min(1).max(200),
        summary: z.string().max(2000).default(""),
        tags: z.array(z.string().min(1).max(60)).default([]),
      }),
    )
    .default([]),
  update_knowledge_points: z
    .array(
      z.object({
        knowledge_point_id: z.string().min(1),
        title: z.string().min(1).max(200).optional(),
        summary: z.string().max(2000).optional(),
        tags: z.array(z.string().min(1).max(60)).optional(),
      }),
    )
    .default([]),
  remove_knowledge_point_ids: z.array(z.string().min(1)).default([]),
});

export type MutateSubjectDagInput = z.infer<typeof mutateSubjectDagInputSchema>;

export interface DagEdge {
  from_node_id: string;
  to_node_id: string;
}

export interface DagNodeDetail {
  id: string;
  subject_id: string;
  title: string;
  description: string;
  learning_objectives: string[];
  status: z.infer<typeof nodeStatusSchema>;
  estimated_minutes: number;
  started_at: string | null;
  completed_at: string | null;
  skip_reason: string | null;
  prerequisite_ids: string[];
  dependent_ids: string[];
  knowledge_points: KnowledgePoint[];
  materials: SourceMaterial[];
  created_at: string;
  updated_at: string;
}

export interface SubjectSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  status: z.infer<typeof subjectStatusSchema>;
  mastery_threshold: z.infer<typeof masteryThresholdSchema>;
  tags: string[];
  total_nodes: number;
  completed_nodes: number;
  in_progress_nodes: number;
  available_nodes: number;
  total_knowledge_points: number;
  mastered_knowledge_points: number;
  due_review_count: number;
  critical_review_count: number;
  average_retrievability: number | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface SubjectDetail extends SubjectSummary {
  materials: SourceMaterial[];
  nodes: DagNodeDetail[];
  edges: DagEdge[];
}

// --- Quiz Schemas ---

export const quizOptionSchema = z.object({
  key: z.string().min(1).max(20),
  text: z.string().min(1).max(2000),
});

export type QuizOption = z.infer<typeof quizOptionSchema>;

export const createQuizQuestionInputSchema = z.object({
  question_type: questionTypeSchema,
  prompt_markdown: z.string().min(1).max(8000),
  options: z.array(quizOptionSchema).optional(),
  reference_answer: z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
  grading_rubric: z.string().max(4000).default(""),
  knowledge_point_ids: z.array(z.string().min(1)).min(1),
});

export type CreateQuizQuestionInput = z.infer<typeof createQuizQuestionInputSchema>;

export const createQuizInputSchema = z.object({
  subject_id: z.string().min(1),
  node_id: z.string().min(1).optional(),
  title: z.string().min(1).max(200),
  instructions: z.string().max(4000).default(""),
  quiz_type: quizTypeSchema.default("node_assessment"),
  questions: z.array(createQuizQuestionInputSchema).min(1),
});

export type CreateQuizInput = z.infer<typeof createQuizInputSchema>;

export const submitQuizAnswerInputSchema = z.object({
  question_id: z.string().min(1),
  answer: z.union([z.string(), z.boolean(), z.array(z.string()), z.null()]),
  confidence: confidenceLevelSchema.nullable().optional(),
  user_note: z.string().max(2000).default(""),
});

export const submitQuizInputSchema = z.object({
  answers: z.array(submitQuizAnswerInputSchema).min(1),
});

export type SubmitQuizInput = z.infer<typeof submitQuizInputSchema>;

export const gradeQuizInputSchema = z.object({
  quiz_id: z.string().min(1),
  overall_feedback: z.string().max(6000),
  question_grades: z
    .array(
      z.object({
        question_id: z.string().min(1),
        verdict: agentVerdictSchema,
        feedback: z.string().max(4000),
      }),
    )
    .default([]),
  knowledge_point_ratings: z
    .array(
      z.object({
        knowledge_point_id: z.string().min(1),
        mastery_level: evaluatedMasteryLevelSchema,
        notes: z.string().max(2000).default(""),
      }),
    )
    .min(1),
});

export type GradeQuizInput = z.infer<typeof gradeQuizInputSchema>;

export interface QuizAnswerImage {
  id: string;
  quiz_id: string;
  question_id: string;
  filename: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  created_at: string;
}

export interface QuizQuestionDetail {
  id: string;
  quiz_id: string;
  order_index: number;
  question_type: z.infer<typeof questionTypeSchema>;
  prompt_markdown: string;
  options: QuizOption[] | null;
  reference_answer?: string | boolean | string[] | null;
  grading_rubric?: string;
  knowledge_point_ids: string[];
  knowledge_points: Array<{ id: string; title: string }>;
  answer: {
    value: string | boolean | string[] | null;
    confidence: z.infer<typeof confidenceLevelSchema> | null;
    user_note: string;
    objective_is_correct: boolean | null;
    agent_feedback: string | null;
    agent_verdict: z.infer<typeof agentVerdictSchema> | null;
    updated_at: string;
  } | null;
  images: QuizAnswerImage[];
}

export interface QuizSummary {
  id: string;
  subject_id: string;
  subject_title: string;
  node_id: string | null;
  node_title: string | null;
  title: string;
  quiz_type: z.infer<typeof quizTypeSchema>;
  status: z.infer<typeof quizStatusSchema>;
  question_count: number;
  target_kp_ids: string[];
  dashboard_url: string;
  created_at: string;
  submitted_at: string | null;
  graded_at: string | null;
}

export interface QuizDetail extends QuizSummary {
  instructions: string;
  overall_feedback: string | null;
  questions: QuizQuestionDetail[];
  grading_outcomes?: Array<{
    knowledge_point_id: string;
    knowledge_point_title: string;
    mastery_level: z.infer<typeof evaluatedMasteryLevelSchema>;
    fsrs_rating: z.infer<typeof fsrsRatingSchema>;
    scheduled_due: string;
    notes: string;
  }>;
}

// --- Review Queue & Overview ---

export interface ReviewQueueItem {
  knowledge_point_id: string;
  title: string;
  summary: string;
  tags: string[];
  subject_id: string;
  subject_title: string;
  subject_status: z.infer<typeof subjectStatusSchema>;
  node_id: string;
  node_title: string;
  mastery_level: z.infer<typeof masteryLevelSchema>;
  fsrs: FsrsSnapshot;
}

export interface LearningOverview {
  generated_at: string;
  dashboard_url: string;
  profile: LearnerProfile;
  stats: {
    active_subjects: number;
    completed_subjects: number;
    archived_subjects: number;
    total_nodes: number;
    completed_nodes: number;
    in_progress_nodes: number;
    total_knowledge_points: number;
    mastery_distribution: Record<z.infer<typeof masteryLevelSchema>, number>;
    critical_review_count: number;
    due_review_count: number;
    upcoming_review_count: number;
    pending_quizzes_count: number;
    submitted_ungraded_quizzes_count: number;
  };
  subjects: SubjectSummary[];
  active_nodes: Array<{
    subject_id: string;
    subject_title: string;
    node_id: string;
    node_title: string;
    started_at: string | null;
    completed_kp_count: number;
    total_kp_count: number;
  }>;
  pending_quizzes: QuizSummary[];
  submitted_ungraded_quizzes: QuizSummary[];
  top_review_items: ReviewQueueItem[];
}
