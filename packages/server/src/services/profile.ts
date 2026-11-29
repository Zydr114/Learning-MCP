import {
  type LearnerProfile,
  type UpdateLearnerProfileInput,
  updateLearnerProfileInputSchema,
} from "@learning-mcp/shared";
import type { DatabaseContext } from "../db/connection.js";

interface ProfileRow {
  display_name: string;
  background_summary: string;
  explanation_style: string;
  preferred_language: string;
  daily_review_limit: number;
  default_mastery_threshold: "familiar" | "mastered";
  extra_preferences_json: string;
  updated_at: string;
}

export class ProfileService {
  constructor(private readonly ctx: DatabaseContext) {}

  getProfile(): LearnerProfile {
    const row = this.ctx.db
      .prepare("SELECT * FROM learner_profile WHERE id = 1")
      .get() as ProfileRow | undefined;

    if (!row) {
      const now = new Date().toISOString();
      this.ctx.db
        .prepare("INSERT INTO learner_profile (id, updated_at) VALUES (1, ?)")
        .run(now);
      return this.getProfile();
    }

    return {
      display_name: row.display_name,
      background_summary: row.background_summary,
      explanation_style: row.explanation_style,
      preferred_language: row.preferred_language,
      daily_review_limit: Number(row.daily_review_limit),
      default_mastery_threshold: row.default_mastery_threshold,
      extra_preferences: JSON.parse(row.extra_preferences_json || "[]"),
      updated_at: row.updated_at,
    };
  }

  updateProfile(rawInput: UpdateLearnerProfileInput): LearnerProfile {
    const input = updateLearnerProfileInputSchema.parse(rawInput);
    const current = this.getProfile();
    const now = new Date().toISOString();

    const next: LearnerProfile = {
      display_name: input.display_name ?? current.display_name,
      background_summary: input.background_summary ?? current.background_summary,
      explanation_style: input.explanation_style ?? current.explanation_style,
      preferred_language: input.preferred_language ?? current.preferred_language,
      daily_review_limit: input.daily_review_limit ?? current.daily_review_limit,
      default_mastery_threshold:
        input.default_mastery_threshold ?? current.default_mastery_threshold,
      extra_preferences: input.extra_preferences ?? current.extra_preferences,
      updated_at: now,
    };

    this.ctx.db
      .prepare(
        `UPDATE learner_profile
         SET display_name = ?,
             background_summary = ?,
             explanation_style = ?,
             preferred_language = ?,
             daily_review_limit = ?,
             default_mastery_threshold = ?,
             extra_preferences_json = ?,
             updated_at = ?
         WHERE id = 1`,
      )
      .run(
        next.display_name,
        next.background_summary,
        next.explanation_style,
        next.preferred_language,
        next.daily_review_limit,
        next.default_mastery_threshold,
        JSON.stringify(next.extra_preferences),
        next.updated_at,
      );

    return next;
  }
}
