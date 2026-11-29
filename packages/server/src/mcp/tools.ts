import fs from "node:fs";
import {
  createQuizInputSchema,
  createSubjectInputSchema,
  evaluatedMasteryLevelSchema,
  gradeQuizInputSchema,
  mutateSubjectDagInputSchema,
  quizStatusSchema,
  subjectStatusSchema,
  updateLearnerProfileInputSchema,
  updateSubjectInputSchema,
} from "@learning-mcp/shared";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { AppError } from "../errors.js";
import type { AppServices } from "../services/container.js";

function okJson(data: unknown): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function handleToolError(err: unknown): CallToolResult {
  if (err instanceof AppError) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              error: err.code,
              message: err.message,
              ...(err.details !== undefined ? { details: err.details } : {}),
            },
            null,
            2,
          ),
        },
      ],
    };
  }
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify({ error: "INTERNAL_ERROR", message }, null, 2) }],
  };
}

export function registerMcpTools(server: McpServer, services: AppServices): void {
  // 1. get_learning_overview
  server.registerTool(
    "get_learning_overview",
    {
      title: "Get Learning Overview",
      description:
        "获取学习者的全局知识图景：个人画像与偏好、全部科目状态与进度、遗忘预警与今日复习计数、正在学习的节点，以及待批改/待作答测验提醒。推荐在新会话开始时最先调用。",
      inputSchema: {},
    },
    async () => {
      try {
        return okJson(services.overview.getOverview());
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 2. get_learner_profile
  server.registerTool(
    "get_learner_profile",
    {
      title: "Get Learner Profile",
      description: "获取完整的学习者背景摘要、讲解风格偏好、每日复习上限与扩展偏好条目。",
      inputSchema: {},
    },
    async () => {
      try {
        return okJson(services.profile.getProfile());
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 3. update_learner_profile
  server.registerTool(
    "update_learner_profile",
    {
      title: "Update Learner Profile",
      description: "更新学习者的背景摘要、教学/讲解偏好、每日复习上限、默认通关门槛或自由扩展偏好。",
      inputSchema: updateLearnerProfileInputSchema.shape,
    },
    async (args) => {
      try {
        return okJson(services.profile.updateProfile(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 4. list_subjects
  server.registerTool(
    "list_subjects",
    {
      title: "List Subjects",
      description: "列出用户的所有学习科目及其节点进度、知识点掌握率与 FSRS 待复习统计。",
      inputSchema: {
        status: subjectStatusSchema.optional().describe("按科目状态筛选：active | completed | archived"),
      },
    },
    async (args) => {
      try {
        return okJson(services.subject.listSubjects({ status: args.status }));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 5. get_subject_detail
  server.registerTool(
    "get_subject_detail",
    {
      title: "Get Subject Detail",
      description:
        "获取指定科目的完整 DAG 图谱（按拓扑排序的节点、依赖边、各节点锁定/可学/学习中/完成状态）、来源材料与每个知识点的实时 FSRS 记忆留存率。",
      inputSchema: {
        subject_id: z.string().min(1).describe("科目 ID"),
      },
    },
    async (args) => {
      try {
        return okJson(services.subject.getSubjectDetail(args.subject_id));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 6. create_subject
  server.registerTool(
    "create_subject",
    {
      title: "Create Subject",
      description:
        "在完成充分规划（结合用户材料、搜索资料与多轮追问摸清知识背景）后，一次性创建包含 DAG 学习节点、前置依赖边、知识点与来源材料的科目。自动校验 DAG 无环并初始化解锁状态。",
      inputSchema: createSubjectInputSchema.shape,
    },
    async (args) => {
      try {
        return okJson(services.subject.createSubject(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 7. update_subject
  server.registerTool(
    "update_subject",
    {
      title: "Update Subject",
      description:
        "更新科目基本信息、切换科目状态（active / completed 完结 / archived 归档停止复习）、或增删来源材料。",
      inputSchema: updateSubjectInputSchema.shape,
    },
    async (args) => {
      try {
        return okJson(services.subject.updateSubject(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 8. mutate_subject_dag
  server.registerTool(
    "mutate_subject_dag",
    {
      title: "Mutate Subject DAG",
      description:
        "在学习过程中安全动态演化科目 DAG：增删改未完成节点、调整依赖边、增删改知识点。事务内自动执行防成环校验、保护已完成节点历史，并重算解锁状态。",
      inputSchema: mutateSubjectDagInputSchema.shape,
    },
    async (args) => {
      try {
        return okJson(services.subject.mutateSubjectDag(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 9. start_node
  server.registerTool(
    "start_node",
    {
      title: "Start Learning Node",
      description:
        "开始学习一个处于 available 状态的 DAG 节点（前置节点必须已全部完成）。返回该节点的学习目标、知识点清单、关联来源材料及前置节点状态。",
      inputSchema: {
        node_id: z.string().min(1).describe("DAG 节点 ID"),
      },
    },
    async (args) => {
      try {
        return okJson(services.subject.startNode(args.node_id));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 10. complete_node
  server.registerTool(
    "complete_node",
    {
      title: "Complete Learning Node",
      description:
        "将学习中的节点标记为已完成并自动解锁下游依赖节点。默认严格校验该节点下所有知识点均已达到科目通关门槛；若未达标会返回薄弱清单，或可通过 force_reason 显式跳过。",
      inputSchema: {
        node_id: z.string().min(1).describe("DAG 节点 ID"),
        force_reason: z
          .string()
          .max(500)
          .optional()
          .describe("可选：若用户确实已有基础希望跳过门槛校验，必须填写明确理由"),
      },
    },
    async (args) => {
      try {
        return okJson(
          services.subject.completeNode(args.node_id, {
            force_reason: args.force_reason,
          }),
        );
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 11. create_quiz
  server.registerTool(
    "create_quiz",
    {
      title: "Create Quiz",
      description:
        "在 Web Dashboard 中创建一份测验试卷（支持单选、多选、判断、填空、简答、代码题，题干支持 Markdown/LaTeX 公式/代码块），并返回测验 ID 与网页直达作答链接。",
      inputSchema: createQuizInputSchema.shape,
    },
    async (args) => {
      try {
        const quiz = services.quiz.createQuiz(args);
        return okJson({
          quiz_id: quiz.id,
          title: quiz.title,
          status: quiz.status,
          question_count: quiz.question_count,
          dashboard_url: quiz.dashboard_url,
          message: `测验已创建，请引导用户在浏览器打开 ${quiz.dashboard_url} 作答并在提交后通知你调用 get_quiz_submission 批改。`,
        });
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 12. list_quizzes
  server.registerTool(
    "list_quizzes",
    {
      title: "List Quizzes",
      description: "查询测验列表，支持按状态（pending 待作答 / submitted 待批改 / graded 已批改）、科目或节点筛选。",
      inputSchema: {
        status: quizStatusSchema.optional(),
        subject_id: z.string().min(1).optional(),
        node_id: z.string().min(1).optional(),
      },
    },
    async (args) => {
      try {
        return okJson(services.quiz.listQuizzes(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 13. get_quiz_submission
  server.registerTool(
    "get_quiz_submission",
    {
      title: "Get Quiz Submission",
      description:
        "拉取用户在 Web Dashboard 提交的完整答卷（含参考答案、评分细则、客观题预检结果、每题信心标记与困惑备注，以及用户上传的手写草稿图片）。默认附带原生图像块供多模态 Agent 阅卷。",
      inputSchema: {
        quiz_id: z.string().min(1).describe("测验 ID"),
        include_images: z
          .boolean()
          .optional()
          .default(true)
          .describe("是否将用户上传的手写/截图作为 MCP image 内容块一并返回（默认 true）"),
      },
    },
    async (args) => {
      try {
        const { quiz, images } = services.quiz.getQuizSubmissionForAgent(args.quiz_id);
        const content: CallToolResult["content"] = [
          {
            type: "text",
            text: JSON.stringify(
              {
                quiz,
                uploaded_images: images.map((img) => ({
                  image_id: img.image_id,
                  question_id: img.question_id,
                  question_order: img.question_order,
                  original_name: img.original_name,
                  mime_type: img.mime_type,
                  local_path: img.local_path,
                  url: img.url,
                })),
              },
              null,
              2,
            ),
          },
        ];

        if (args.include_images !== false && images.length > 0) {
          for (const img of images) {
            if (!fs.existsSync(img.local_path)) continue;
            const buf = fs.readFileSync(img.local_path);
            content.push({
              type: "text",
              text: `[附图] 第 ${img.question_order} 题 (${img.question_id}) 用户上传图片: ${img.original_name}`,
            });
            content.push({
              type: "image",
              data: buf.toString("base64"),
              mimeType: img.mime_type,
            });
          }
        }

        return { content };
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 14. grade_quiz
  server.registerTool(
    "grade_quiz",
    {
      title: "Grade Quiz",
      description:
        "提交对已交卷测验的严格批改结果（总体反馈、逐题判定与评语，以及每个被测知识点的 5 级严格掌握度评级：unfamiliar/aware/familiar/mastered/expert）。事务内自动更新 FSRS 遗忘曲线并检查关联节点是否已达标可完成。",
      inputSchema: gradeQuizInputSchema.shape,
    },
    async (args) => {
      try {
        return okJson(services.quiz.gradeQuiz(args));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 15. get_review_queue
  server.registerTool(
    "get_review_queue",
    {
      title: "Get Review Queue",
      description:
        "根据 FSRS 算法实时计算并生成待复习与遗忘预警知识点清单（按紧急度 critical -> due -> upcoming 与记忆留存率从低到高排序，已归档科目自动排除）。",
      inputSchema: {
        subject_id: z.string().min(1).optional().describe("可选：只看指定科目的复习队列"),
        include_upcoming: z
          .boolean()
          .optional()
          .default(true)
          .describe("是否包含未来 3 天内即将到期的知识点（默认 true）"),
        include_fresh: z
          .boolean()
          .optional()
          .default(false)
          .describe("是否包含记忆仍稳固的知识点（默认 false）"),
        limit: z.number().int().min(1).max(200).optional().describe("最多返回条数"),
      },
    },
    async (args) => {
      try {
        return okJson(
          services.fsrs.getReviewQueue({
            subject_id: args.subject_id,
            include_upcoming: args.include_upcoming,
            include_fresh: args.include_fresh,
            limit: args.limit,
          }),
        );
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 16. get_knowledge_point_history
  server.registerTool(
    "get_knowledge_point_history",
    {
      title: "Get Knowledge Point History",
      description: "获取单个知识点的当前 FSRS 记忆参数、实时留存率及完整历史评分与复习日志。",
      inputSchema: {
        knowledge_point_id: z.string().min(1).describe("知识点 ID"),
      },
    },
    async (args) => {
      try {
        return okJson(services.fsrs.getKnowledgePointHistory(args.knowledge_point_id));
      } catch (err) {
        return handleToolError(err);
      }
    },
  );

  // 17. record_knowledge_review
  server.registerTool(
    "record_knowledge_review",
    {
      title: "Record Knowledge Point Review",
      description:
        "在非 Web 试卷场景（如口头抽查复习或对话巩固后），直接记录一个或多个知识点的严格 5 级掌握度评级并自动更新 FSRS 排程。",
      inputSchema: {
        reviews: z
          .array(
            z.object({
              knowledge_point_id: z.string().min(1),
              mastery_level: evaluatedMasteryLevelSchema,
              notes: z.string().max(2000).default(""),
            }),
          )
          .min(1),
      },
    },
    async (args) => {
      try {
        const results = services.dbCtx.transaction(() =>
          args.reviews.map((item) =>
            services.fsrs.applyReview(item.knowledge_point_id, item.mastery_level, {
              notes: item.notes,
            }),
          ),
        );
        return okJson({ updated_count: results.length, results });
      } catch (err) {
        return handleToolError(err);
      }
    },
  );
}
