import {
  type LearningOverview,
  type MasteryLevel,
  meetsMasteryThreshold,
} from "@learning-mcp/shared";
import type { ServerConfig } from "../config.js";
import type { DatabaseContext } from "../db/connection.js";
import { FsrsService, type KnowledgePointRow, hydrateKnowledgePoint } from "./fsrs.js";
import { ProfileService } from "./profile.js";
import { QuizService } from "./quiz.js";
import { SubjectService } from "./subject.js";

export class OverviewService {
  private readonly profileService: ProfileService;
  private readonly subjectService: SubjectService;
  private readonly fsrsService: FsrsService;
  private readonly quizService: QuizService;

  constructor(
    private readonly ctx: DatabaseContext,
    private readonly config: ServerConfig,
  ) {
    this.profileService = new ProfileService(ctx);
    this.subjectService = new SubjectService(ctx);
    this.fsrsService = new FsrsService(ctx);
    this.quizService = new QuizService(ctx, config);
  }

  getOverview(now = new Date()): LearningOverview {
    const profile = this.profileService.getProfile();
    const subjects = this.subjectService.listSubjects({}, now);
    const pendingQuizzes = this.quizService.listQuizzes({ status: "pending" });
    const submittedUngradedQuizzes = this.quizService.listQuizzes({ status: "submitted" });

    const allReviewItems = this.fsrsService.getReviewQueue({
      include_upcoming: true,
      include_fresh: false,
      now,
    });

    const masteryDistribution: Record<MasteryLevel, number> = {
      unlearned: 0,
      unfamiliar: 0,
      aware: 0,
      familiar: 0,
      mastered: 0,
      expert: 0,
    };

    const kpRows = this.ctx.db
      .prepare("SELECT mastery_level FROM knowledge_points")
      .all() as Array<{ mastery_level: MasteryLevel }>;
    for (const kp of kpRows) {
      masteryDistribution[kp.mastery_level] += 1;
    }

    let activeSubjects = 0;
    let completedSubjects = 0;
    let archivedSubjects = 0;
    let totalNodes = 0;
    let completedNodes = 0;
    let inProgressNodes = 0;

    for (const s of subjects) {
      if (s.status === "active") activeSubjects += 1;
      else if (s.status === "completed") completedSubjects += 1;
      else archivedSubjects += 1;
      totalNodes += s.total_nodes;
      completedNodes += s.completed_nodes;
      inProgressNodes += s.in_progress_nodes;
    }

    let criticalCount = 0;
    let dueCount = 0;
    let upcomingCount = 0;
    for (const item of allReviewItems) {
      if (item.fsrs.forgetting_status === "critical") criticalCount += 1;
      else if (item.fsrs.forgetting_status === "due") dueCount += 1;
      else if (item.fsrs.forgetting_status === "upcoming") upcomingCount += 1;
    }

    const activeNodeRows = this.ctx.db
      .prepare(
        `SELECT n.id AS node_id, n.title AS node_title, n.started_at,
                s.id AS subject_id, s.title AS subject_title, s.mastery_threshold
         FROM dag_nodes n
         JOIN subjects s ON s.id = n.subject_id
         WHERE n.status = 'in_progress' AND s.status = 'active'
         ORDER BY n.started_at DESC`,
      )
      .all() as Array<{
      node_id: string;
      node_title: string;
      started_at: string | null;
      subject_id: string;
      subject_title: string;
      mastery_threshold: "familiar" | "mastered";
    }>;

    const activeNodes = activeNodeRows.map((an) => {
      const nodeKps = this.ctx.db
        .prepare("SELECT * FROM knowledge_points WHERE node_id = ?")
        .all(an.node_id) as unknown as KnowledgePointRow[];
      const completedKpCount = nodeKps
        .map((r) => hydrateKnowledgePoint(r, now))
        .filter((kp) => meetsMasteryThreshold(kp.mastery_level, an.mastery_threshold))
        .length;

      return {
        subject_id: an.subject_id,
        subject_title: an.subject_title,
        node_id: an.node_id,
        node_title: an.node_title,
        started_at: an.started_at,
        completed_kp_count: completedKpCount,
        total_kp_count: nodeKps.length,
      };
    });

    return {
      generated_at: now.toISOString(),
      dashboard_url: this.config.publicBaseUrl,
      profile,
      stats: {
        active_subjects: activeSubjects,
        completed_subjects: completedSubjects,
        archived_subjects: archivedSubjects,
        total_nodes: totalNodes,
        completed_nodes: completedNodes,
        in_progress_nodes: inProgressNodes,
        total_knowledge_points: kpRows.length,
        mastery_distribution: masteryDistribution,
        critical_review_count: criticalCount,
        due_review_count: dueCount,
        upcoming_review_count: upcomingCount,
        pending_quizzes_count: pendingQuizzes.length,
        submitted_ungraded_quizzes_count: submittedUngradedQuizzes.length,
      },
      subjects,
      active_nodes: activeNodes,
      pending_quizzes: pendingQuizzes,
      submitted_ungraded_quizzes: submittedUngradedQuizzes,
      top_review_items: allReviewItems.slice(0, profile.daily_review_limit),
    };
  }
}
