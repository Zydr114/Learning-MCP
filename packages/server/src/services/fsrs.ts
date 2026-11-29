import crypto from "node:crypto";
import {
  type EvaluatedMasteryLevel,
  FORGETTING_META,
  type ForgettingStatus,
  type FsrsRatingName,
  type FsrsSnapshot,
  type FsrsStateName,
  type KnowledgePoint,
  type MasteryLevel,
  type ReviewLog,
  type ReviewQueueItem,
  type SubjectStatus,
  evaluatedMasteryLevelSchema,
} from "@learning-mcp/shared";
import {
  type Card,
  type Grade,
  Rating,
  State,
  createEmptyCard,
  fsrs,
} from "ts-fsrs";
import type { DatabaseContext } from "../db/connection.js";
import { NotFoundError } from "../errors.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface KnowledgePointRow {
  id: string;
  subject_id: string;
  node_id: string;
  title: string;
  summary: string;
  tags_json: string;
  mastery_level: MasteryLevel;
  fsrs_state: FsrsStateName;
  fsrs_due: string | null;
  fsrs_stability: number;
  fsrs_difficulty: number;
  fsrs_elapsed_days: number;
  fsrs_scheduled_days: number;
  fsrs_reps: number;
  fsrs_lapses: number;
  fsrs_learning_steps: number;
  fsrs_last_review: string | null;
  created_at: string;
  updated_at: string;
}

interface ReviewQueueRow extends KnowledgePointRow {
  subject_title: string;
  subject_status: SubjectStatus;
  node_title: string;
}

interface ReviewLogRow {
  id: string;
  knowledge_point_id: string;
  quiz_id: string | null;
  mastery_level: EvaluatedMasteryLevel;
  fsrs_rating: FsrsRatingName;
  retrievability_before: number;
  stability_after: number;
  difficulty_after: number;
  scheduled_due: string;
  notes: string;
  reviewed_at: string;
}

const STATE_NAME_TO_ENUM: Record<FsrsStateName, State> = {
  New: State.New,
  Learning: State.Learning,
  Review: State.Review,
  Relearning: State.Relearning,
};

const ENUM_TO_STATE_NAME: Record<State, FsrsStateName> = {
  [State.New]: "New",
  [State.Learning]: "Learning",
  [State.Review]: "Review",
  [State.Relearning]: "Relearning",
};

const GRADE_TO_NAME: Record<Grade, FsrsRatingName> = {
  [Rating.Again]: "Again",
  [Rating.Hard]: "Hard",
  [Rating.Good]: "Good",
  [Rating.Easy]: "Easy",
};

const scheduler = fsrs({
  enable_fuzz: false,
  enable_short_term: true,
});

/**
 * Maps our strict 5-level mastery grading to FSRS's 4 review ratings.
 * - unfamiliar -> Again
 * - aware -> Again when regressing from Review state, otherwise Hard
 * - familiar -> Hard
 * - mastered -> Good
 * - expert -> Easy
 */
export function mapMasteryToFsrsGrade(
  level: EvaluatedMasteryLevel,
  currentState: FsrsStateName,
): Grade {
  switch (level) {
    case "unfamiliar":
      return Rating.Again;
    case "aware":
      return currentState === "Review" ? Rating.Again : Rating.Hard;
    case "familiar":
      return Rating.Hard;
    case "mastered":
      return Rating.Good;
    case "expert":
      return Rating.Easy;
  }
}

export function rowToFsrsCard(row: KnowledgePointRow, now: Date): Card {
  if (row.mastery_level === "unlearned" || !row.fsrs_last_review) {
    return createEmptyCard(now);
  }
  return {
    due: row.fsrs_due ? new Date(row.fsrs_due) : now,
    stability: Number(row.fsrs_stability),
    difficulty: Number(row.fsrs_difficulty),
    elapsed_days: Number(row.fsrs_elapsed_days),
    scheduled_days: Number(row.fsrs_scheduled_days),
    reps: Number(row.fsrs_reps),
    lapses: Number(row.fsrs_lapses),
    learning_steps: Number(row.fsrs_learning_steps ?? 0),
    state: STATE_NAME_TO_ENUM[row.fsrs_state] ?? State.New,
    last_review: new Date(row.fsrs_last_review),
  };
}

export function computeFsrsSnapshot(row: KnowledgePointRow, now = new Date()): FsrsSnapshot {
  if (row.mastery_level === "unlearned" || !row.fsrs_last_review) {
    return {
      state: "New",
      due: null,
      stability: 0,
      difficulty: 0,
      elapsed_days: 0,
      scheduled_days: 0,
      reps: 0,
      lapses: 0,
      last_review: null,
      retrievability: 0,
      overdue_days: 0,
      forgetting_status: "unlearned",
    };
  }

  const card = rowToFsrsCard(row, now);
  const rawRetr = scheduler.get_retrievability(card, now, false);
  const retrievability = Math.max(0, Math.min(1, Number.isFinite(rawRetr) ? rawRetr : 0));

  const dueDate = row.fsrs_due ? new Date(row.fsrs_due) : now;
  const overdueDays = Math.max(0, (now.getTime() - dueDate.getTime()) / DAY_MS);
  const daysUntilDue = (dueDate.getTime() - now.getTime()) / DAY_MS;
  const stability = Number(row.fsrs_stability);

  let forgettingStatus: ForgettingStatus;
  if (
    row.mastery_level === "unfamiliar" ||
    retrievability < 0.7 ||
    (stability > 0 && overdueDays > stability * 0.5)
  ) {
    forgettingStatus = "critical";
  } else if (now.getTime() >= dueDate.getTime() || retrievability < 0.9) {
    forgettingStatus = "due";
  } else if (daysUntilDue <= 3) {
    forgettingStatus = "upcoming";
  } else {
    forgettingStatus = "fresh";
  }

  return {
    state: row.fsrs_state,
    due: row.fsrs_due,
    stability: Number(stability.toFixed(4)),
    difficulty: Number(Number(row.fsrs_difficulty).toFixed(4)),
    elapsed_days: Number(row.fsrs_elapsed_days),
    scheduled_days: Number(row.fsrs_scheduled_days),
    reps: Number(row.fsrs_reps),
    lapses: Number(row.fsrs_lapses),
    last_review: row.fsrs_last_review,
    retrievability: Number(retrievability.toFixed(4)),
    overdue_days: Number(overdueDays.toFixed(2)),
    forgetting_status: forgettingStatus,
  };
}

export function hydrateKnowledgePoint(
  row: KnowledgePointRow,
  now = new Date(),
): KnowledgePoint {
  return {
    id: row.id,
    subject_id: row.subject_id,
    node_id: row.node_id,
    title: row.title,
    summary: row.summary,
    tags: JSON.parse(row.tags_json || "[]"),
    mastery_level: row.mastery_level,
    fsrs: computeFsrsSnapshot(row, now),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export interface ReviewQueueOptions {
  subject_id?: string;
  include_upcoming?: boolean;
  include_fresh?: boolean;
  limit?: number;
  now?: Date;
}

export class FsrsService {
  constructor(private readonly ctx: DatabaseContext) {}

  applyReview(
    knowledgePointId: string,
    rawMasteryLevel: EvaluatedMasteryLevel,
    options: { quiz_id?: string | null; notes?: string; now?: Date } = {},
  ): { knowledge_point: KnowledgePoint; review_log: ReviewLog } {
    const masteryLevel = evaluatedMasteryLevelSchema.parse(rawMasteryLevel);
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();

    return this.ctx.transaction(() => {
      const row = this.ctx.db
        .prepare("SELECT * FROM knowledge_points WHERE id = ?")
        .get(knowledgePointId) as KnowledgePointRow | undefined;

      if (!row) {
        throw new NotFoundError(`Knowledge point not found: ${knowledgePointId}`);
      }

      const beforeSnapshot = computeFsrsSnapshot(row, now);
      const card = rowToFsrsCard(row, now);
      const grade = mapMasteryToFsrsGrade(masteryLevel, row.fsrs_state);
      const next = scheduler.next(card, now, grade);
      const nextCard = next.card;

      const nextStateName = ENUM_TO_STATE_NAME[nextCard.state] ?? "Review";
      const nextRatingName = GRADE_TO_NAME[grade];
      const nextDueIso = nextCard.due.toISOString();
      const nextLastReviewIso = (nextCard.last_review ?? now).toISOString();

      this.ctx.db
        .prepare(
          `UPDATE knowledge_points
           SET mastery_level = ?,
               fsrs_state = ?,
               fsrs_due = ?,
               fsrs_stability = ?,
               fsrs_difficulty = ?,
               fsrs_elapsed_days = ?,
               fsrs_scheduled_days = ?,
               fsrs_reps = ?,
               fsrs_lapses = ?,
               fsrs_learning_steps = ?,
               fsrs_last_review = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .run(
          masteryLevel,
          nextStateName,
          nextDueIso,
          nextCard.stability,
          nextCard.difficulty,
          nextCard.elapsed_days,
          nextCard.scheduled_days,
          nextCard.reps,
          nextCard.lapses,
          nextCard.learning_steps ?? 0,
          nextLastReviewIso,
          nowIso,
          knowledgePointId,
        );

      const logId = `rev_${crypto.randomUUID().slice(0, 12)}`;
      const notes = options.notes ?? "";
      const quizId = options.quiz_id ?? null;

      this.ctx.db
        .prepare(
          `INSERT INTO review_logs (
             id, knowledge_point_id, quiz_id, mastery_level, fsrs_rating,
             retrievability_before, stability_after, difficulty_after,
             scheduled_due, notes, reviewed_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          logId,
          knowledgePointId,
          quizId,
          masteryLevel,
          nextRatingName,
          beforeSnapshot.retrievability,
          nextCard.stability,
          nextCard.difficulty,
          nextDueIso,
          notes,
          nowIso,
        );

      const updatedRow = this.ctx.db
        .prepare("SELECT * FROM knowledge_points WHERE id = ?")
        .get(knowledgePointId) as unknown as KnowledgePointRow;

      return {
        knowledge_point: hydrateKnowledgePoint(updatedRow, now),
        review_log: {
          id: logId,
          knowledge_point_id: knowledgePointId,
          quiz_id: quizId,
          mastery_level: masteryLevel,
          fsrs_rating: nextRatingName,
          retrievability_before: beforeSnapshot.retrievability,
          stability_after: Number(nextCard.stability.toFixed(4)),
          difficulty_after: Number(nextCard.difficulty.toFixed(4)),
          scheduled_due: nextDueIso,
          notes,
          reviewed_at: nowIso,
        },
      };
    });
  }

  getReviewQueue(options: ReviewQueueOptions = {}): ReviewQueueItem[] {
    const now = options.now ?? new Date();
    const includeUpcoming = options.include_upcoming ?? true;
    const includeFresh = options.include_fresh ?? false;

    const params: string[] = [];
    let where = "s.status != 'archived' AND kp.mastery_level != 'unlearned'";
    if (options.subject_id) {
      where += " AND kp.subject_id = ?";
      params.push(options.subject_id);
    }

    const rows = this.ctx.db
      .prepare(
        `SELECT kp.*, s.title AS subject_title, s.status AS subject_status, n.title AS node_title
         FROM knowledge_points kp
         JOIN subjects s ON s.id = kp.subject_id
         JOIN dag_nodes n ON n.id = kp.node_id
         WHERE ${where}`,
      )
      .all(...params) as unknown as ReviewQueueRow[];

    const items: ReviewQueueItem[] = [];
    for (const row of rows) {
      const fsrsSnap = computeFsrsSnapshot(row, now);
      if (fsrsSnap.forgetting_status === "unlearned") continue;
      if (fsrsSnap.forgetting_status === "upcoming" && !includeUpcoming) continue;
      if (fsrsSnap.forgetting_status === "fresh" && !includeFresh) continue;

      items.push({
        knowledge_point_id: row.id,
        title: row.title,
        summary: row.summary,
        tags: JSON.parse(row.tags_json || "[]"),
        subject_id: row.subject_id,
        subject_title: row.subject_title,
        subject_status: row.subject_status,
        node_id: row.node_id,
        node_title: row.node_title,
        mastery_level: row.mastery_level,
        fsrs: fsrsSnap,
      });
    }

    items.sort((a, b) => {
      const prioDiff =
        FORGETTING_META[a.fsrs.forgetting_status].priority -
        FORGETTING_META[b.fsrs.forgetting_status].priority;
      if (prioDiff !== 0) return prioDiff;

      const retrDiff = a.fsrs.retrievability - b.fsrs.retrievability;
      if (Math.abs(retrDiff) > 1e-6) return retrDiff;

      return b.fsrs.overdue_days - a.fsrs.overdue_days;
    });

    if (options.limit !== undefined && options.limit > 0) {
      return items.slice(0, options.limit);
    }
    return items;
  }

  getKnowledgePointHistory(
    knowledgePointId: string,
    now = new Date(),
  ): { knowledge_point: KnowledgePoint; logs: ReviewLog[] } {
    const row = this.ctx.db
      .prepare("SELECT * FROM knowledge_points WHERE id = ?")
      .get(knowledgePointId) as unknown as KnowledgePointRow | undefined;

    if (!row) {
      throw new NotFoundError(`Knowledge point not found: ${knowledgePointId}`);
    }

    const logRows = this.ctx.db
      .prepare(
        `SELECT * FROM review_logs
         WHERE knowledge_point_id = ?
         ORDER BY reviewed_at DESC`,
      )
      .all(knowledgePointId) as unknown as ReviewLogRow[];

    return {
      knowledge_point: hydrateKnowledgePoint(row, now),
      logs: logRows.map((l) => ({
        id: l.id,
        knowledge_point_id: l.knowledge_point_id,
        quiz_id: l.quiz_id,
        mastery_level: l.mastery_level,
        fsrs_rating: l.fsrs_rating,
        retrievability_before: Number(l.retrievability_before),
        stability_after: Number(l.stability_after),
        difficulty_after: Number(l.difficulty_after),
        scheduled_due: l.scheduled_due,
        notes: l.notes,
        reviewed_at: l.reviewed_at,
      })),
    };
  }
}
