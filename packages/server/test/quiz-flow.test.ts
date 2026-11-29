import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { openDatabase, type DatabaseContext } from "../src/db/connection.js";
import { runMigrations } from "../src/db/migrations.js";
import { ConflictError } from "../src/errors.js";
import { OverviewService } from "../src/services/overview.js";
import { QuizService } from "../src/services/quiz.js";
import { SubjectService } from "../src/services/subject.js";

// Valid 1x1 transparent PNG bytes
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

describe("End-to-end Quiz lifecycle, image attachments & grading", () => {
  let ctx: DatabaseContext;
  let tmpDir: string;

  afterEach(() => {
    ctx?.close();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("completes create -> image attach -> submit -> agent fetch -> grade -> node unlock", () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "learning-mcp-quiz-test-"));
    const config = loadConfig({
      dataDir: tmpDir,
      dbPath: ":memory:",
      port: 8765,
    });
    ctx = openDatabase(":memory:");
    runMigrations(ctx);

    const subjectService = new SubjectService(ctx);
    const quizService = new QuizService(ctx, config);
    const overviewService = new OverviewService(ctx, config);

    const subject = subjectService.createSubject({
      title: "概率论",
      description: "概率论核心",
      category: "数学",
      mastery_threshold: "familiar",
      tags: ["math"],
      materials: [],
      nodes: [
        {
          key: "n1",
          title: "条件概率与贝叶斯",
          description: "",
          learning_objectives: ["掌握贝叶斯公式推导"],
          estimated_minutes: 45,
          prerequisites: [],
          knowledge_points: [
            { title: "条件概率定义", summary: "", tags: [] },
            { title: "贝叶斯定理", summary: "", tags: [] },
          ],
        },
        {
          key: "n2",
          title: "随机变量与分布",
          description: "",
          learning_objectives: [],
          estimated_minutes: 60,
          prerequisites: ["n1"],
          knowledge_points: [{ title: "期望与方差", summary: "", tags: [] }],
        },
      ],
    });

    const node1 = subject.nodes[0]!;
    const [kp1, kp2] = node1.knowledge_points;
    subjectService.startNode(node1.id);

    // 1. Agent creates quiz
    const quiz = quizService.createQuiz({
      subject_id: subject.id,
      node_id: node1.id,
      title: "条件概率与贝叶斯随堂测验",
      instructions: "请独立完成，推导题可拍照上传草稿。",
      quiz_type: "node_assessment",
      questions: [
        {
          question_type: "single_choice",
          prompt_markdown: "已知 $P(A)=0.4, P(A \\cap B)=0.1$, 则 $P(B|A)$ 为？",
          options: [
            { key: "A", text: "0.25" },
            { key: "B", text: "0.4" },
          ],
          reference_answer: "A",
          grading_rubric: "直接套用条件概率定义",
          knowledge_point_ids: [kp1.id],
        },
        {
          question_type: "multiple_choice",
          prompt_markdown: "下列关于独立性与互斥的说法正确的是？",
          options: [
            { key: "A", text: "独立事件可同时发生" },
            { key: "B", text: "正概率互斥事件一定不独立" },
            { key: "C", text: "互斥等价于独立" },
          ],
          reference_answer: ["A", "B"],
          grading_rubric: "区分互斥与独立",
          knowledge_point_ids: [kp1.id],
        },
        {
          question_type: "short_answer",
          prompt_markdown: "请写出贝叶斯定理并手写推导过程。",
          reference_answer: "P(A|B) = P(B|A)P(A)/P(B)",
          grading_rubric: "需体现乘法公式与全概率展开",
          knowledge_point_ids: [kp2.id],
        },
      ],
    });

    expect(quiz.status).toBe("pending");
    expect(quiz.dashboard_url).toBe(`http://127.0.0.1:8765/quizzes/${quiz.id}`);

    // Pending quiz hides reference answers from student web view
    const studentView = quizService.getQuizDetail(quiz.id, {
      includeReferenceAnswers: false,
    });
    expect(studentView.questions[0]!.reference_answer).toBeUndefined();

    // 2. Attach handwritten draft image to Q3
    const q1 = quiz.questions[0]!;
    const q2 = quiz.questions[1]!;
    const q3 = quiz.questions[2]!;
    const img = quizService.attachQuestionImage(quiz.id, q3.id, {
      originalname: "bayes-proof.png",
      mimetype: "image/png",
      buffer: TINY_PNG,
    });
    expect(img.mime_type).toBe("image/png");
    const resolved = quizService.resolveUploadedImagePath(quiz.id, img.filename);
    expect(fs.existsSync(resolved.fullPath)).toBe(true);

    // Cannot grade before submission
    expect(() =>
      quizService.gradeQuiz({
        quiz_id: quiz.id,
        overall_feedback: "too early",
        question_grades: [],
        knowledge_point_ratings: [{ knowledge_point_id: kp1.id, mastery_level: "mastered", notes: "" }],
      }),
    ).toThrow(ConflictError);

    // 3. Student submits quiz
    const submitted = quizService.submitQuiz(quiz.id, {
      answers: [
        { question_id: q1.id, answer: "A", confidence: "confident", user_note: "" },
        { question_id: q2.id, answer: ["B", "A"], confidence: "guessed", user_note: "B选项是蒙的" },
        {
          question_id: q3.id,
          answer: "见附图手写推导",
          confidence: "confident",
          user_note: "",
        },
      ],
    });
    expect(submitted.status).toBe("submitted");
    expect(submitted.questions[0]!.answer?.objective_is_correct).toBe(true);
    expect(submitted.questions[1]!.answer?.objective_is_correct).toBe(true);
    expect(submitted.questions[2]!.answer?.objective_is_correct).toBeNull();

    // Overview alerts Agent that there is 1 submitted-ungraded quiz
    const ovBeforeGrade = overviewService.getOverview();
    expect(ovBeforeGrade.stats.submitted_ungraded_quizzes_count).toBe(1);

    // 4. Agent fetches submission including uploaded image metadata
    const submission = quizService.getQuizSubmissionForAgent(quiz.id);
    expect(submission.images).toHaveLength(1);
    expect(submission.images[0]!.question_order).toBe(3);
    expect(fs.existsSync(submission.images[0]!.local_path)).toBe(true);

    // 5. Agent grades quiz strictly (notices Q2 was guessed -> familiar instead of mastered!)
    const graded = quizService.gradeQuiz({
      quiz_id: quiz.id,
      overall_feedback: "贝叶斯推导清晰，但互斥与独立概念仍需巩固。",
      question_grades: [
        { question_id: q1.id, verdict: "correct", feedback: "计算准确" },
        { question_id: q2.id, verdict: "partial", feedback: "虽选对但自注蒙的，建议复盘定义" },
        { question_id: q3.id, verdict: "correct", feedback: "手写步骤完整严谨" },
      ],
      knowledge_point_ratings: [
        { knowledge_point_id: kp1.id, mastery_level: "familiar", notes: "独立与互斥区分略犹豫" },
        { knowledge_point_id: kp2.id, mastery_level: "mastered", notes: "手写推导清晰无误" },
      ],
    });

    expect(graded.quiz.status).toBe("graded");
    expect(graded.quiz.grading_outcomes).toHaveLength(2);
    expect(graded.node_readiness?.passed).toBe(true);

    // 6. Now complete_node passes and unlocks n2!
    const done = subjectService.completeNode(node1.id);
    expect(done.node.status).toBe("completed");
    expect(done.newly_unlocked_nodes).toHaveLength(1);
    expect(done.newly_unlocked_nodes[0]!.title).toBe("随机变量与分布");
  });
});
