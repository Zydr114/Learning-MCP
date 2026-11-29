import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  type AgentVerdict,
  type ConfidenceLevel,
  type CreateQuizInput,
  type EvaluatedMasteryLevel,
  type FsrsRatingName,
  type GradeQuizInput,
  MAX_IMAGE_SIZE_BYTES,
  type QuestionType,
  type QuizAnswerImage,
  type QuizDetail,
  type QuizOption,
  type QuizQuestionDetail,
  type QuizStatus,
  type QuizSummary,
  type QuizType,
  type SubmitQuizInput,
  createQuizInputSchema,
  gradeQuizInputSchema,
  submitQuizInputSchema,
} from "@learning-mcp/shared";
import type { ServerConfig } from "../config.js";
import type { DatabaseContext } from "../db/connection.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors.js";
import { FsrsService } from "./fsrs.js";
import { SubjectService } from "./subject.js";

interface QuizRow {
  id: string;
  subject_id: string;
  subject_title: string;
  node_id: string | null;
  node_title: string | null;
  title: string;
  instructions: string;
  quiz_type: QuizType;
  status: QuizStatus;
  target_kp_ids_json: string;
  overall_feedback: string | null;
  created_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  question_count?: number;
}

interface QuizQuestionRow {
  id: string;
  quiz_id: string;
  order_index: number;
  question_type: QuestionType;
  prompt_markdown: string;
  options_json: string | null;
  reference_answer_json: string | null;
  grading_rubric: string;
  kp_ids_json: string;
}

interface QuizAnswerRow {
  id: string;
  quiz_id: string;
  question_id: string;
  answer_json: string;
  confidence: ConfidenceLevel | null;
  user_note: string;
  objective_is_correct: number | null;
  agent_feedback: string | null;
  agent_verdict: AgentVerdict | null;
  updated_at: string;
}

interface QuizImageRow {
  id: string;
  quiz_id: string;
  question_id: string;
  filename: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

interface ReviewOutcomeRow {
  knowledge_point_id: string;
  knowledge_point_title: string;
  mastery_level: EvaluatedMasteryLevel;
  fsrs_rating: FsrsRatingName;
  scheduled_due: string;
  notes: string;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

function evaluateObjectiveAnswer(
  questionType: QuestionType,
  userAnswer: string | boolean | string[] | null,
  referenceAnswer: string | boolean | string[] | null,
): boolean | null {
  if (referenceAnswer === null || referenceAnswer === undefined) return null;
  if (userAnswer === null || userAnswer === undefined) {
    if (
      questionType === "single_choice" ||
      questionType === "multiple_choice" ||
      questionType === "true_false"
    ) {
      return false;
    }
    return null;
  }

  switch (questionType) {
    case "single_choice": {
      const a = String(userAnswer).trim().toLowerCase();
      const ref = String(referenceAnswer).trim().toLowerCase();
      return a === ref;
    }
    case "true_false": {
      const normBool = (v: unknown): boolean | null => {
        if (typeof v === "boolean") return v;
        const s = String(v).trim().toLowerCase();
        if (s === "true" || s === "1" || s === "yes" || s === "对" || s === "正确") return true;
        if (s === "false" || s === "0" || s === "no" || s === "错" || s === "错误") return false;
        return null;
      };
      const a = normBool(userAnswer);
      const ref = normBool(referenceAnswer);
      if (a === null || ref === null) return null;
      return a === ref;
    }
    case "multiple_choice": {
      const toSet = (v: unknown): Set<string> => {
        if (Array.isArray(v)) {
          return new Set(v.map((x) => String(x).trim().toLowerCase()).filter(Boolean));
        }
        return new Set(
          String(v)
            .split(",")
            .map((x) => x.trim().toLowerCase())
            .filter(Boolean),
        );
      };
      const aSet = toSet(userAnswer);
      const refSet = toSet(referenceAnswer);
      if (aSet.size !== refSet.size) return false;
      for (const item of refSet) {
        if (!aSet.has(item)) return false;
      }
      return true;
    }
    default:
      return null;
  }
}

export interface AgentSubmissionImagePayload {
  image_id: string;
  question_id: string;
  question_order: number;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  local_path: string;
  url: string;
}

export class QuizService {
  private readonly fsrsService: FsrsService;
  private readonly subjectService: SubjectService;

  constructor(
    private readonly ctx: DatabaseContext,
    private readonly config: ServerConfig,
  ) {
    this.fsrsService = new FsrsService(ctx);
    this.subjectService = new SubjectService(ctx);
  }

  private quizDashboardUrl(quizId: string): string {
    return `${this.config.publicBaseUrl}/quizzes/${quizId}`;
  }

  private imagePublicUrl(quizId: string, filename: string): string {
    return `${this.config.publicBaseUrl}/api/uploads/${encodeURIComponent(quizId)}/${encodeURIComponent(filename)}`;
  }

  createQuiz(rawInput: CreateQuizInput, now = new Date()): QuizDetail {
    const input = createQuizInputSchema.parse(rawInput);
    const nowIso = now.toISOString();

    const subjectRow = this.ctx.db
      .prepare("SELECT id FROM subjects WHERE id = ?")
      .get(input.subject_id);
    if (!subjectRow) {
      throw new NotFoundError(`Subject not found: ${input.subject_id}`);
    }

    if (input.node_id) {
      const nodeRow = this.ctx.db
        .prepare("SELECT id FROM dag_nodes WHERE id = ? AND subject_id = ?")
        .get(input.node_id, input.subject_id);
      if (!nodeRow) {
        throw new ValidationError(
          `Node "${input.node_id}" does not belong to subject "${input.subject_id}"`,
        );
      }
    }

    // Collect & validate all referenced knowledge points
    const targetKpSet = new Set<string>();
    for (let i = 0; i < input.questions.length; i += 1) {
      const q = input.questions[i]!;
      if (
        (q.question_type === "single_choice" || q.question_type === "multiple_choice") &&
        (!q.options || q.options.length < 2)
      ) {
        throw new ValidationError(
          `Question #${i + 1} (${q.question_type}) must provide at least 2 options.`,
        );
      }
      for (const kpId of q.knowledge_point_ids) {
        targetKpSet.add(kpId);
      }
    }

    const kpCheckStmt = this.ctx.db.prepare(
      "SELECT id FROM knowledge_points WHERE id = ? AND subject_id = ?",
    );
    for (const kpId of targetKpSet) {
      if (!kpCheckStmt.get(kpId, input.subject_id)) {
        throw new ValidationError(
          `Knowledge point "${kpId}" does not belong to subject "${input.subject_id}"`,
        );
      }
    }

    const quizId = makeId("quiz");

    this.ctx.transaction(() => {
      this.ctx.db
        .prepare(
          `INSERT INTO quizzes (
             id, subject_id, node_id, title, instructions, quiz_type, status,
             target_kp_ids_json, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        )
        .run(
          quizId,
          input.subject_id,
          input.node_id ?? null,
          input.title,
          input.instructions,
          input.quiz_type,
          JSON.stringify([...targetKpSet]),
          nowIso,
        );

      const insertQ = this.ctx.db.prepare(
        `INSERT INTO quiz_questions (
           id, quiz_id, order_index, question_type, prompt_markdown,
           options_json, reference_answer_json, grading_rubric, kp_ids_json
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      input.questions.forEach((q, idx) => {
        insertQ.run(
          makeId("q"),
          quizId,
          idx + 1,
          q.question_type,
          q.prompt_markdown,
          q.options ? JSON.stringify(q.options) : null,
          q.reference_answer !== undefined ? JSON.stringify(q.reference_answer) : null,
          q.grading_rubric,
          JSON.stringify(q.knowledge_point_ids),
        );
      });
    });

    return this.getQuizDetail(quizId, { includeReferenceAnswers: true });
  }

  listQuizzes(
    filter: { status?: QuizStatus; subject_id?: string; node_id?: string } = {},
  ): QuizSummary[] {
    const clauses: string[] = [];
    const params: string[] = [];

    if (filter.status) {
      clauses.push("q.status = ?");
      params.push(filter.status);
    }
    if (filter.subject_id) {
      clauses.push("q.subject_id = ?");
      params.push(filter.subject_id);
    }
    if (filter.node_id) {
      clauses.push("q.node_id = ?");
      params.push(filter.node_id);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.ctx.db
      .prepare(
        `SELECT q.*,
                s.title AS subject_title,
                n.title AS node_title,
                (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count
         FROM quizzes q
         JOIN subjects s ON s.id = q.subject_id
         LEFT JOIN dag_nodes n ON n.id = q.node_id
         ${where}
         ORDER BY q.created_at DESC`,
      )
      .all(...params) as unknown as QuizRow[];

    return rows.map((r) => this.toQuizSummary(r));
  }

  getQuizDetail(
    quizId: string,
    options: { includeReferenceAnswers?: boolean } = {},
  ): QuizDetail {
    const row = this.ctx.db
      .prepare(
        `SELECT q.*,
                s.title AS subject_title,
                n.title AS node_title,
                (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count
         FROM quizzes q
         JOIN subjects s ON s.id = q.subject_id
         LEFT JOIN dag_nodes n ON n.id = q.node_id
         WHERE q.id = ?`,
      )
      .get(quizId) as unknown as QuizRow | undefined;

    if (!row) {
      throw new NotFoundError(`Quiz not found: ${quizId}`);
    }

    const includeRefs = options.includeReferenceAnswers ?? row.status === "graded";

    const questionRows = this.ctx.db
      .prepare("SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC")
      .all(quizId) as unknown as QuizQuestionRow[];

    const answerRows = this.ctx.db
      .prepare("SELECT * FROM quiz_answers WHERE quiz_id = ?")
      .all(quizId) as unknown as QuizAnswerRow[];

    const imageRows = this.ctx.db
      .prepare("SELECT * FROM quiz_answer_images WHERE quiz_id = ? ORDER BY created_at ASC")
      .all(quizId) as unknown as QuizImageRow[];

    const kpTitleRows = this.ctx.db
      .prepare("SELECT id, title FROM knowledge_points WHERE subject_id = ?")
      .all(row.subject_id) as Array<{ id: string; title: string }>;
    const kpTitleMap = new Map(kpTitleRows.map((k) => [k.id, k.title]));

    const answerByQuestion = new Map(answerRows.map((a) => [a.question_id, a]));
    const imagesByQuestion = new Map<string, QuizAnswerImage[]>();

    for (const img of imageRows) {
      const list = imagesByQuestion.get(img.question_id) ?? [];
      list.push({
        id: img.id,
        quiz_id: img.quiz_id,
        question_id: img.question_id,
        filename: img.filename,
        original_name: img.original_name,
        mime_type: img.mime_type,
        size_bytes: Number(img.size_bytes),
        url: this.imagePublicUrl(img.quiz_id, img.filename),
        created_at: img.created_at,
      });
      imagesByQuestion.set(img.question_id, list);
    }

    const questions: QuizQuestionDetail[] = questionRows.map((qr) => {
      const kpIds: string[] = JSON.parse(qr.kp_ids_json || "[]");
      const ans = answerByQuestion.get(qr.id);
      const qDetail: QuizQuestionDetail = {
        id: qr.id,
        quiz_id: qr.quiz_id,
        order_index: Number(qr.order_index),
        question_type: qr.question_type,
        prompt_markdown: qr.prompt_markdown,
        options: qr.options_json ? (JSON.parse(qr.options_json) as QuizOption[]) : null,
        knowledge_point_ids: kpIds,
        knowledge_points: kpIds.map((id) => ({
          id,
          title: kpTitleMap.get(id) ?? id,
        })),
        answer: ans
          ? {
              value: JSON.parse(ans.answer_json),
              confidence: ans.confidence,
              user_note: ans.user_note,
              objective_is_correct:
                ans.objective_is_correct === null
                  ? null
                  : Boolean(ans.objective_is_correct),
              agent_feedback: ans.agent_feedback,
              agent_verdict: ans.agent_verdict,
              updated_at: ans.updated_at,
            }
          : null,
        images: imagesByQuestion.get(qr.id) ?? [],
      };

      if (includeRefs) {
        qDetail.reference_answer =
          qr.reference_answer_json !== null
            ? JSON.parse(qr.reference_answer_json)
            : null;
        qDetail.grading_rubric = qr.grading_rubric;
      }

      return qDetail;
    });

    let gradingOutcomes: QuizDetail["grading_outcomes"];
    if (row.status === "graded") {
      const outcomeRows = this.ctx.db
        .prepare(
          `SELECT rl.knowledge_point_id, kp.title AS knowledge_point_title,
                  rl.mastery_level, rl.fsrs_rating, rl.scheduled_due, rl.notes
           FROM review_logs rl
           JOIN knowledge_points kp ON kp.id = rl.knowledge_point_id
           WHERE rl.quiz_id = ?
           ORDER BY rl.reviewed_at ASC`,
        )
        .all(quizId) as unknown as ReviewOutcomeRow[];

      gradingOutcomes = outcomeRows.map((o) => ({
        knowledge_point_id: o.knowledge_point_id,
        knowledge_point_title: o.knowledge_point_title,
        mastery_level: o.mastery_level,
        fsrs_rating: o.fsrs_rating,
        scheduled_due: o.scheduled_due,
        notes: o.notes,
      }));
    }

    return {
      ...this.toQuizSummary(row),
      instructions: row.instructions,
      overall_feedback: row.overall_feedback,
      questions,
      grading_outcomes: gradingOutcomes,
    };
  }

  attachQuestionImage(
    quizId: string,
    questionId: string,
    file: { originalname: string; mimetype: string; buffer: Buffer },
  ): QuizAnswerImage {
    const quizRow = this.ctx.db
      .prepare("SELECT id, status FROM quizzes WHERE id = ?")
      .get(quizId) as { id: string; status: QuizStatus } | undefined;
    if (!quizRow) {
      throw new NotFoundError(`Quiz not found: ${quizId}`);
    }
    if (quizRow.status !== "pending") {
      throw new ConflictError("Images can only be uploaded while quiz is pending.");
    }

    const qRow = this.ctx.db
      .prepare("SELECT id FROM quiz_questions WHERE id = ? AND quiz_id = ?")
      .get(questionId, quizId);
    if (!qRow) {
      throw new NotFoundError(`Question "${questionId}" not found in quiz "${quizId}"`);
    }

    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      throw new ValidationError(
        `Unsupported image MIME type "${file.mimetype}". Allowed: ${ALLOWED_IMAGE_MIME_TYPES.join(", ")}`,
      );
    }
    if (file.buffer.byteLength === 0 || file.buffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
      throw new ValidationError(
        `Image size must be between 1 byte and ${MAX_IMAGE_SIZE_BYTES} bytes.`,
      );
    }

    const ext = MIME_TO_EXT[file.mimetype] ?? ".bin";
    const imageId = makeId("img");
    const filename = `${imageId}${ext}`;
    const quizDir = path.join(this.config.uploadsDir, quizId);
    fs.mkdirSync(quizDir, { recursive: true });
    const fullPath = path.join(quizDir, filename);
    fs.writeFileSync(fullPath, file.buffer);

    const nowIso = new Date().toISOString();
    const safeOriginal = path.basename(file.originalname || filename).slice(0, 180);

    this.ctx.db
      .prepare(
        `INSERT INTO quiz_answer_images (
           id, quiz_id, question_id, filename, original_name, mime_type, size_bytes, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        imageId,
        quizId,
        questionId,
        filename,
        safeOriginal,
        file.mimetype,
        file.buffer.byteLength,
        nowIso,
      );

    return {
      id: imageId,
      quiz_id: quizId,
      question_id: questionId,
      filename,
      original_name: safeOriginal,
      mime_type: file.mimetype,
      size_bytes: file.buffer.byteLength,
      url: this.imagePublicUrl(quizId, filename),
      created_at: nowIso,
    };
  }

  deleteQuestionImage(quizId: string, imageId: string): void {
    const quizRow = this.ctx.db
      .prepare("SELECT status FROM quizzes WHERE id = ?")
      .get(quizId) as { status: QuizStatus } | undefined;
    if (!quizRow) {
      throw new NotFoundError(`Quiz not found: ${quizId}`);
    }
    if (quizRow.status !== "pending") {
      throw new ConflictError("Images can only be removed while quiz is pending.");
    }

    const imgRow = this.ctx.db
      .prepare("SELECT filename FROM quiz_answer_images WHERE id = ? AND quiz_id = ?")
      .get(imageId, quizId) as { filename: string } | undefined;
    if (!imgRow) {
      throw new NotFoundError(`Image not found: ${imageId}`);
    }

    this.ctx.db
      .prepare("DELETE FROM quiz_answer_images WHERE id = ? AND quiz_id = ?")
      .run(imageId, quizId);

    const filePath = path.join(this.config.uploadsDir, quizId, imgRow.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  resolveUploadedImagePath(
    quizId: string,
    filename: string,
  ): { fullPath: string; mimeType: string } {
    if (
      quizId.includes("/") ||
      quizId.includes("\\") ||
      quizId.includes("..") ||
      filename.includes("/") ||
      filename.includes("\\") ||
      filename.includes("..")
    ) {
      throw new ValidationError("Invalid upload path.");
    }

    const row = this.ctx.db
      .prepare(
        "SELECT mime_type FROM quiz_answer_images WHERE quiz_id = ? AND filename = ?",
      )
      .get(quizId, filename) as { mime_type: string } | undefined;

    if (!row) {
      throw new NotFoundError("Uploaded image not found.");
    }

    const fullPath = path.resolve(this.config.uploadsDir, quizId, filename);
    const uploadsRoot = path.resolve(this.config.uploadsDir);
    if (!fullPath.startsWith(uploadsRoot + path.sep)) {
      throw new ValidationError("Invalid upload path.");
    }
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundError("Uploaded image file missing on disk.");
    }

    return { fullPath, mimeType: row.mime_type };
  }

  submitQuiz(quizId: string, rawInput: SubmitQuizInput, now = new Date()): QuizDetail {
    const input = submitQuizInputSchema.parse(rawInput);
    const nowIso = now.toISOString();

    this.ctx.transaction(() => {
      const quizRow = this.ctx.db
        .prepare("SELECT id, status FROM quizzes WHERE id = ?")
        .get(quizId) as { id: string; status: QuizStatus } | undefined;
      if (!quizRow) {
        throw new NotFoundError(`Quiz not found: ${quizId}`);
      }
      if (quizRow.status !== "pending") {
        throw new ConflictError(
          `Quiz "${quizId}" is already ${quizRow.status} and cannot be resubmitted.`,
        );
      }

      const questionRows = this.ctx.db
        .prepare("SELECT * FROM quiz_questions WHERE quiz_id = ?")
        .all(quizId) as unknown as QuizQuestionRow[];
      const qMap = new Map(questionRows.map((q) => [q.id, q]));

      const upsertAnswer = this.ctx.db.prepare(
        `INSERT INTO quiz_answers (
           id, quiz_id, question_id, answer_json, confidence, user_note,
           objective_is_correct, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(question_id) DO UPDATE SET
           answer_json = excluded.answer_json,
           confidence = excluded.confidence,
           user_note = excluded.user_note,
           objective_is_correct = excluded.objective_is_correct,
           updated_at = excluded.updated_at`,
      );

      for (const ans of input.answers) {
        const qRow = qMap.get(ans.question_id);
        if (!qRow) {
          throw new ValidationError(
            `Question "${ans.question_id}" does not belong to quiz "${quizId}"`,
          );
        }
        const refVal =
          qRow.reference_answer_json !== null
            ? JSON.parse(qRow.reference_answer_json)
            : null;
        const objCorrect = evaluateObjectiveAnswer(
          qRow.question_type,
          ans.answer,
          refVal,
        );

        upsertAnswer.run(
          makeId("ans"),
          quizId,
          ans.question_id,
          JSON.stringify(ans.answer),
          ans.confidence ?? null,
          ans.user_note ?? "",
          objCorrect === null ? null : objCorrect ? 1 : 0,
          nowIso,
        );
      }

      this.ctx.db
        .prepare("UPDATE quizzes SET status = 'submitted', submitted_at = ? WHERE id = ?")
        .run(nowIso, quizId);
    });

    return this.getQuizDetail(quizId, { includeReferenceAnswers: false });
  }

  getQuizSubmissionForAgent(quizId: string): {
    quiz: QuizDetail;
    images: AgentSubmissionImagePayload[];
  } {
    const quiz = this.getQuizDetail(quizId, { includeReferenceAnswers: true });
    const images: AgentSubmissionImagePayload[] = [];

    for (const q of quiz.questions) {
      for (const img of q.images) {
        const localPath = path.resolve(this.config.uploadsDir, quizId, img.filename);
        images.push({
          image_id: img.id,
          question_id: q.id,
          question_order: q.order_index,
          original_name: img.original_name,
          mime_type: img.mime_type,
          size_bytes: img.size_bytes,
          local_path: localPath,
          url: img.url,
        });
      }
    }

    return { quiz, images };
  }

  gradeQuiz(
    rawInput: GradeQuizInput,
    now = new Date(),
  ): {
    quiz: QuizDetail;
    node_readiness: ReturnType<SubjectService["evaluateNodeReadiness"]> | null;
  } {
    const input = gradeQuizInputSchema.parse(rawInput);
    const nowIso = now.toISOString();

    let linkedNodeId: string | null = null;

    this.ctx.transaction(() => {
      const quizRow = this.ctx.db
        .prepare("SELECT id, subject_id, node_id, status FROM quizzes WHERE id = ?")
        .get(input.quiz_id) as
        | { id: string; subject_id: string; node_id: string | null; status: QuizStatus }
        | undefined;

      if (!quizRow) {
        throw new NotFoundError(`Quiz not found: ${input.quiz_id}`);
      }
      if (quizRow.status === "pending") {
        throw new ConflictError(
          `Quiz "${input.quiz_id}" has not been submitted by the user yet.`,
        );
      }
      if (quizRow.status === "graded") {
        throw new ConflictError(`Quiz "${input.quiz_id}" has already been graded.`);
      }

      linkedNodeId = quizRow.node_id;

      // Save per-question grading feedback & verdict
      const qRows = this.ctx.db
        .prepare("SELECT id FROM quiz_questions WHERE quiz_id = ?")
        .all(input.quiz_id) as Array<{ id: string }>;
      const qSet = new Set(qRows.map((q) => q.id));

      for (const qg of input.question_grades) {
        if (!qSet.has(qg.question_id)) {
          throw new ValidationError(
            `Question "${qg.question_id}" does not belong to quiz "${input.quiz_id}"`,
          );
        }

        const existingAns = this.ctx.db
          .prepare("SELECT id FROM quiz_answers WHERE question_id = ?")
          .get(qg.question_id);

        if (existingAns) {
          this.ctx.db
            .prepare(
              `UPDATE quiz_answers
               SET agent_verdict = ?, agent_feedback = ?, updated_at = ?
               WHERE question_id = ?`,
            )
            .run(qg.verdict, qg.feedback, nowIso, qg.question_id);
        } else {
          this.ctx.db
            .prepare(
              `INSERT INTO quiz_answers (
                 id, quiz_id, question_id, answer_json, confidence, user_note,
                 objective_is_correct, agent_feedback, agent_verdict, updated_at
               ) VALUES (?, ?, ?, 'null', NULL, '', NULL, ?, ?, ?)`,
            )
            .run(
              makeId("ans"),
              input.quiz_id,
              qg.question_id,
              qg.feedback,
              qg.verdict,
              nowIso,
            );
        }
      }

      // Validate & apply FSRS ratings for each knowledge point
      const seenKps = new Set<string>();
      for (const rating of input.knowledge_point_ratings) {
        if (seenKps.has(rating.knowledge_point_id)) {
          throw new ValidationError(
            `Duplicate rating for knowledge point "${rating.knowledge_point_id}"`,
          );
        }
        seenKps.add(rating.knowledge_point_id);

        const kpExists = this.ctx.db
          .prepare("SELECT id FROM knowledge_points WHERE id = ? AND subject_id = ?")
          .get(rating.knowledge_point_id, quizRow.subject_id);
        if (!kpExists) {
          throw new ValidationError(
            `Knowledge point "${rating.knowledge_point_id}" does not belong to subject "${quizRow.subject_id}"`,
          );
        }

        this.fsrsService.applyReview(rating.knowledge_point_id, rating.mastery_level, {
          quiz_id: input.quiz_id,
          notes: rating.notes,
          now,
        });
      }

      this.ctx.db
        .prepare(
          `UPDATE quizzes
           SET status = 'graded', overall_feedback = ?, graded_at = ?
           WHERE id = ?`,
        )
        .run(input.overall_feedback, nowIso, input.quiz_id);
    });

    const quiz = this.getQuizDetail(input.quiz_id, { includeReferenceAnswers: true });
    const nodeReadiness = linkedNodeId
      ? this.subjectService.evaluateNodeReadiness(linkedNodeId, now)
      : null;

    return {
      quiz,
      node_readiness: nodeReadiness,
    };
  }

  private toQuizSummary(row: QuizRow): QuizSummary {
    return {
      id: row.id,
      subject_id: row.subject_id,
      subject_title: row.subject_title,
      node_id: row.node_id,
      node_title: row.node_title,
      title: row.title,
      quiz_type: row.quiz_type,
      status: row.status,
      question_count: Number(row.question_count ?? 0),
      target_kp_ids: JSON.parse(row.target_kp_ids_json || "[]"),
      dashboard_url: this.quizDashboardUrl(row.id),
      created_at: row.created_at,
      submitted_at: row.submitted_at,
      graded_at: row.graded_at,
    };
  }
}
