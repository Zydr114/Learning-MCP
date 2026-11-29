import type {
  KnowledgePoint,
  LearnerProfile,
  LearningOverview,
  QuizAnswerImage,
  QuizDetail,
  QuizStatus,
  QuizSummary,
  ReviewLog,
  ReviewQueueItem,
  SubjectDetail,
  SubjectStatus,
  SubjectSummary,
  SubmitQuizInput,
  UpdateLearnerProfileInput,
} from "@learning-mcp/shared";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const errObj = (parsed ?? {}) as { message?: string; error?: string; details?: unknown };
    throw new ApiError(
      res.status,
      errObj.message ?? `请求失败 (${res.status})`,
      errObj.error,
      errObj.details,
    );
  }

  return parsed as T;
}

export interface HealthResponse {
  status: string;
  service: string;
  active_mcp_sessions: number;
  timestamp: string;
}

export const api = {
  getHealth: () => requestJson<HealthResponse>("/api/health"),

  getOverview: () => requestJson<LearningOverview>("/api/overview"),

  getProfile: () => requestJson<LearnerProfile>("/api/profile"),

  updateProfile: (payload: UpdateLearnerProfileInput) =>
    requestJson<LearnerProfile>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listSubjects: (status?: SubjectStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return requestJson<SubjectSummary[]>(`/api/subjects${qs}`);
  },

  getSubjectDetail: (id: string) =>
    requestJson<SubjectDetail>(`/api/subjects/${encodeURIComponent(id)}`),

  getReviewQueue: (params?: {
    subject_id?: string;
    include_upcoming?: boolean;
    include_fresh?: boolean;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.subject_id) sp.set("subject_id", params.subject_id);
    if (params?.include_upcoming !== undefined) {
      sp.set("include_upcoming", String(params.include_upcoming));
    }
    if (params?.include_fresh !== undefined) {
      sp.set("include_fresh", String(params.include_fresh));
    }
    if (params?.limit !== undefined) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return requestJson<ReviewQueueItem[]>(`/api/review-queue${qs ? `?${qs}` : ""}`);
  },

  getKnowledgePointHistory: (kpId: string) =>
    requestJson<{ knowledge_point: KnowledgePoint; logs: ReviewLog[] }>(
      `/api/knowledge-points/${encodeURIComponent(kpId)}/history`,
    ),

  listQuizzes: (params?: { status?: QuizStatus; subject_id?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.subject_id) sp.set("subject_id", params.subject_id);
    const qs = sp.toString();
    return requestJson<QuizSummary[]>(`/api/quizzes${qs ? `?${qs}` : ""}`);
  },

  getQuizDetail: (quizId: string) =>
    requestJson<QuizDetail>(`/api/quizzes/${encodeURIComponent(quizId)}`),

  submitQuiz: (quizId: string, payload: SubmitQuizInput) =>
    requestJson<QuizDetail>(`/api/quizzes/${encodeURIComponent(quizId)}/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadQuizImage: (quizId: string, questionId: string, file: File) => {
    const form = new FormData();
    form.append("image", file);
    return requestJson<QuizAnswerImage>(
      `/api/quizzes/${encodeURIComponent(quizId)}/questions/${encodeURIComponent(questionId)}/images`,
      { method: "POST", body: form },
    );
  },

  deleteQuizImage: (quizId: string, imageId: string) =>
    requestJson<void>(
      `/api/quizzes/${encodeURIComponent(quizId)}/images/${encodeURIComponent(imageId)}`,
      { method: "DELETE" },
    ),
};
