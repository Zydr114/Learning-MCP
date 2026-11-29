import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AppServices } from "../services/container.js";

const STRICT_RUBRIC_TEXT = `严格 5 级掌握度打分标准（严禁放水）：
- unfamiliar (完全不熟悉): 无法回忆核心概念、严重误解或留空。
- aware (了解): 仅有表面印象或仅能识别名词，无法复述原理或独立应用。
- familiar (熟悉): 基本理解但在关键细节有疏漏、推理不够严密，或用户标注“蒙的/不太确定”但勉强答对。
- mastered (掌握): 独立、清晰、准确地解释原理并正确求解标准问题，无实质概念错误。
- expert (完全掌握): 透彻严谨、举一反三，能处理变式、边界条件并给出简洁高质量推导/代码。`;

export function registerMcpPrompts(server: McpServer, services: AppServices): void {
  server.registerPrompt(
    "plan-new-subject",
    {
      title: "Plan a New Subject DAG",
      description: "通过材料调研与严谨多轮追问摸清用户背景后，规划并创建带 DAG 与来源材料的科目",
      argsSchema: {
        topic: z
          .string()
          .optional()
          .describe("可选：用户想学习的学科、语言或技能名称（未传时结合用户消息确定）"),
      },
    },
    async (args) => {
      const profile = services.profile.getProfile();
      const topicLine = args.topic?.trim()
        ? `用户希望系统学习新科目：「${args.topic.trim()}」。`
        : "用户希望系统规划并创建一门新学习科目（请结合用户本条消息中提到的主题与材料确定具体科目；若用户尚未说明主题，先询问想学什么）。";
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                topicLine,
                `当前学习者背景摘要：${profile.background_summary || "（暂无，请在追问中了解）"}`,
                `当前学习风格偏好：${profile.explanation_style}`,
                "",
                "请严格按以下阶段推进，严禁跳过摸底直接调用 create_subject：",
                "1. 先调用 get_learning_overview 了解用户已有科目与知识积累，避免重复规划。",
                "2. 询问或读取用户提供的教材、PPT、课程链接或本地笔记；如无现成材料，可结合网络搜索主流权威路线。",
                "3. 必须通过 2~4 轮有针对性的追问（可附带 2~3 个简短概念探针问题）摸清：当前真实前置基础、目标深度（应用/考试/研究）、每周可投入时间、薄弱环节。",
                "4. 若发现新的长期学习偏好或背景信息，先调用 update_learner_profile 持久化。",
                "5. 输出清晰的 DAG 节点大纲（明确前置依赖关系与每个节点拆解出的最小知识点），待用户明确确认后再调用 create_subject 落库（包含所有来源材料元数据与章节映射）。",
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "teach-node",
    {
      title: "Teach a DAG Node and Assess Mastery",
      description: "按学习偏好开展单节点教学，随后在 Web Dashboard 出题测验并严格批改推进节点",
      argsSchema: {
        node_id: z
          .string()
          .optional()
          .describe("可选：要学习的 DAG 节点 ID（未传时自动查询当前进行中或下一个可学习节点）"),
      },
    },
    async (args) => {
      const profile = services.profile.getProfile();
      const nodeId = args.node_id?.trim();
      const startInstruction = nodeId
        ? `1. 调用 start_node(node_id="${nodeId}") 获取该节点目标、知识点列表与来源材料。`
        : "1. 先调用 get_learning_overview 定位用户当前正在学习（in_progress）的节点，或通过 get_subject_detail 找到下一个处于 available 状态的节点（结合用户消息确认目标节点后，再调用 start_node）。";
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                nodeId
                  ? `请开始教授节点 ${nodeId}。`
                  : "请按 DAG 顺序继续教授用户的当前/下一个学习节点。",
                `学习者偏好：${profile.explanation_style}（语言：${profile.preferred_language}）`,
                "",
                "标准教学闭环：",
                startInstruction,
                "2. 紧扣节点内各个知识点循序渐进讲解，多与用户互动确认理解（主线程专注教学，不要在聊天框刷长篇选择题）。",
                "3. 讲解完成且用户表示准备好检测后，调用 create_quiz 创建一份覆盖本节点所有知识点的综合测验（灵活组合单选/多选/判断/填空/简答/代码题，支持 LaTeX 与手写推导拍照上传），并把返回的 Web Dashboard 链接发给用户去网页作答。",
                "4. 待用户通知交卷后，调用 get_quiz_submission 阅卷（仔细查看客观题预检、用户信心标记、困惑备注及手写草稿图），调用 grade_quiz 严格按 5 级打分并逐题讲解。",
                "5. 若 node_readiness.passed 为 true，调用 complete_node 完成该节点并告知解锁了哪些后续节点；若未达标，针对薄弱知识点补讲并重新巩固。",
                "",
                STRICT_RUBRIC_TEXT,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "review-session",
    {
      title: "Conduct FSRS Spaced Repetition Review",
      description: "基于 FSRS 遗忘预警队列组织高价值复习与抽查测验",
      argsSchema: {
        subject_id: z.string().optional().describe("可选：仅复习指定科目"),
      },
    },
    async (args) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `请为用户组织一次高效复习${args.subject_id?.trim() ? `（限定科目 ${args.subject_id.trim()}）` : "（跨全部活跃与已完结科目）"}。`,
              "1. 调用 get_review_queue 获取 FSRS 实时遗忘预警（critical）与今日到期（due）知识点清单。",
              "2. 向用户简明展示最紧迫的知识点（含实时留存率 R% 与距上次复习间隔），询问选择“在 Web 看板做一套复习测验（create_quiz, quiz_type='review'）”还是“对话快速抽查（结束后调用 record_knowledge_review）”。",
              "3. 复习检测后严格按 5 级掌握度打分更新 FSRS，并对遗忘严重的点做精准回溯讲解。",
              "",
              STRICT_RUBRIC_TEXT,
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "grade-submitted-quiz",
    {
      title: "Grade a Submitted Quiz Strictly",
      description: "拉取用户已交卷测验（含手写草稿图）并按严格 5 级掌握度标准批改入库",
      argsSchema: {
        quiz_id: z
          .string()
          .optional()
          .describe("可选：已提交的测验 ID（未传时自动查询最新的 submitted 待批改测验）"),
      },
    },
    async (args) => {
      const quizId = args.quiz_id?.trim();
      const fetchStep = quizId
        ? `1. 调用 get_quiz_submission(quiz_id="${quizId}", include_images=true) 获取完整答卷、参考答案、客观题预检、每题信心标记/备注以及手写附图。`
        : "1. 先调用 list_quizzes(status='submitted') 查找最新已交卷待批改的测验 ID（若有多份则结合用户消息或列出确认），然后调用 get_quiz_submission(quiz_id=..., include_images=true) 获取完整答卷与手写附图。";
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                quizId
                  ? `用户已提交测验 ${quizId}，请执行严格阅卷流程：`
                  : "用户已提交测验，请查找待批改答卷并执行严格阅卷流程：",
                fetchStep,
                "2. 仔细核对每道主观题和手写推导步骤；若客观题答对但用户标注 confidence='guessed' 或备注不确定，严禁给予 mastered/expert。",
                "3. 调用 grade_quiz 提交逐题 verdict/feedback、总体评语以及每个知识点的 5 级掌握度评分（自动更新 FSRS）。",
                "4. 向用户清晰反馈错因、薄弱知识点和下一步建议；如果该测验绑定了节点且已达标，提示或协助调用 complete_node 解锁下一节点。",
                "",
                STRICT_RUBRIC_TEXT,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );
}
