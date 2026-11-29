import type { DatabaseContext } from "./connection.js";

interface Migration {
  version: number;
  name: string;
  up: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "initial_schema",
    up: `
      CREATE TABLE IF NOT EXISTS learner_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        display_name TEXT NOT NULL DEFAULT '学习者',
        background_summary TEXT NOT NULL DEFAULT '',
        explanation_style TEXT NOT NULL DEFAULT '循序渐进、先直觉后严谨，结合具体例子与反例讲解',
        preferred_language TEXT NOT NULL DEFAULT 'zh-CN',
        daily_review_limit INTEGER NOT NULL DEFAULT 30,
        default_mastery_threshold TEXT NOT NULL DEFAULT 'familiar'
          CHECK (default_mastery_threshold IN ('familiar', 'mastered')),
        extra_preferences_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '通用',
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'completed', 'archived')),
        mastery_threshold TEXT NOT NULL DEFAULT 'familiar'
          CHECK (mastery_threshold IN ('familiar', 'mastered')),
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS dag_nodes (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        learning_objectives_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'locked'
          CHECK (status IN ('locked', 'available', 'in_progress', 'completed')),
        estimated_minutes INTEGER NOT NULL DEFAULT 45,
        started_at TEXT,
        completed_at TEXT,
        skip_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_dag_nodes_subject ON dag_nodes(subject_id);

      CREATE TABLE IF NOT EXISTS dag_edges (
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        from_node_id TEXT NOT NULL REFERENCES dag_nodes(id) ON DELETE CASCADE,
        to_node_id TEXT NOT NULL REFERENCES dag_nodes(id) ON DELETE CASCADE,
        PRIMARY KEY (subject_id, from_node_id, to_node_id),
        CHECK (from_node_id != to_node_id)
      );

      CREATE INDEX IF NOT EXISTS idx_dag_edges_to ON dag_edges(to_node_id);

      CREATE TABLE IF NOT EXISTS source_materials (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        node_id TEXT REFERENCES dag_nodes(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        material_type TEXT NOT NULL
          CHECK (material_type IN ('book', 'ppt', 'pdf', 'web', 'note', 'video', 'other')),
        location TEXT NOT NULL DEFAULT '',
        chapter_ref TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_source_materials_subject ON source_materials(subject_id);
      CREATE INDEX IF NOT EXISTS idx_source_materials_node ON source_materials(node_id);

      CREATE TABLE IF NOT EXISTS knowledge_points (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        node_id TEXT NOT NULL REFERENCES dag_nodes(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        tags_json TEXT NOT NULL DEFAULT '[]',
        mastery_level TEXT NOT NULL DEFAULT 'unlearned'
          CHECK (mastery_level IN ('unlearned', 'unfamiliar', 'aware', 'familiar', 'mastered', 'expert')),
        fsrs_state TEXT NOT NULL DEFAULT 'New'
          CHECK (fsrs_state IN ('New', 'Learning', 'Review', 'Relearning')),
        fsrs_due TEXT,
        fsrs_stability REAL NOT NULL DEFAULT 0,
        fsrs_difficulty REAL NOT NULL DEFAULT 0,
        fsrs_elapsed_days INTEGER NOT NULL DEFAULT 0,
        fsrs_scheduled_days INTEGER NOT NULL DEFAULT 0,
        fsrs_reps INTEGER NOT NULL DEFAULT 0,
        fsrs_lapses INTEGER NOT NULL DEFAULT 0,
        fsrs_last_review TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_kp_subject ON knowledge_points(subject_id);
      CREATE INDEX IF NOT EXISTS idx_kp_node ON knowledge_points(node_id);
      CREATE INDEX IF NOT EXISTS idx_kp_due ON knowledge_points(fsrs_due);

      CREATE TABLE IF NOT EXISTS quizzes (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        node_id TEXT REFERENCES dag_nodes(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        instructions TEXT NOT NULL DEFAULT '',
        quiz_type TEXT NOT NULL DEFAULT 'node_assessment'
          CHECK (quiz_type IN ('node_assessment', 'review', 'diagnostic')),
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'submitted', 'graded')),
        target_kp_ids_json TEXT NOT NULL DEFAULT '[]',
        overall_feedback TEXT,
        created_at TEXT NOT NULL,
        submitted_at TEXT,
        graded_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_quizzes_subject ON quizzes(subject_id);
      CREATE INDEX IF NOT EXISTS idx_quizzes_status ON quizzes(status);

      CREATE TABLE IF NOT EXISTS quiz_questions (
        id TEXT PRIMARY KEY,
        quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        order_index INTEGER NOT NULL,
        question_type TEXT NOT NULL
          CHECK (question_type IN ('single_choice', 'multiple_choice', 'true_false', 'fill_blank', 'short_answer', 'code')),
        prompt_markdown TEXT NOT NULL,
        options_json TEXT,
        reference_answer_json TEXT,
        grading_rubric TEXT NOT NULL DEFAULT '',
        kp_ids_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, order_index);

      CREATE TABLE IF NOT EXISTS quiz_answers (
        id TEXT PRIMARY KEY,
        quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL UNIQUE REFERENCES quiz_questions(id) ON DELETE CASCADE,
        answer_json TEXT NOT NULL,
        confidence TEXT CHECK (confidence IS NULL OR confidence IN ('confident', 'unsure', 'guessed')),
        user_note TEXT NOT NULL DEFAULT '',
        objective_is_correct INTEGER,
        agent_feedback TEXT,
        agent_verdict TEXT CHECK (agent_verdict IS NULL OR agent_verdict IN ('correct', 'partial', 'incorrect')),
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_quiz_answers_quiz ON quiz_answers(quiz_id);

      CREATE TABLE IF NOT EXISTS quiz_answer_images (
        id TEXT PRIMARY KEY,
        quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_quiz_images_quiz ON quiz_answer_images(quiz_id, question_id);

      CREATE TABLE IF NOT EXISTS review_logs (
        id TEXT PRIMARY KEY,
        knowledge_point_id TEXT NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
        quiz_id TEXT REFERENCES quizzes(id) ON DELETE SET NULL,
        mastery_level TEXT NOT NULL
          CHECK (mastery_level IN ('unfamiliar', 'aware', 'familiar', 'mastered', 'expert')),
        fsrs_rating TEXT NOT NULL
          CHECK (fsrs_rating IN ('Again', 'Hard', 'Good', 'Easy')),
        retrievability_before REAL NOT NULL,
        stability_after REAL NOT NULL,
        difficulty_after REAL NOT NULL,
        scheduled_due TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        reviewed_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_review_logs_kp ON review_logs(knowledge_point_id, reviewed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_review_logs_quiz ON review_logs(quiz_id);
    `,
  },
  {
    version: 2,
    name: "add_fsrs_learning_steps",
    up: `
      ALTER TABLE knowledge_points ADD COLUMN fsrs_learning_steps INTEGER NOT NULL DEFAULT 0;
    `,
  },
];

export function runMigrations(ctx: DatabaseContext): void {
  const { db, transaction } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare("SELECT version FROM schema_migrations")
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => Number(r.version)));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    transaction(() => {
      db.exec(migration.up);
      db.prepare(
        "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
      ).run(migration.version, migration.name, new Date().toISOString());
    });
  }

  // Ensure singleton learner_profile row exists
  const existingProfile = db
    .prepare("SELECT id FROM learner_profile WHERE id = 1")
    .get();
  if (!existingProfile) {
    db.prepare(
      "INSERT INTO learner_profile (id, updated_at) VALUES (1, ?)",
    ).run(new Date().toISOString());
  }
}
