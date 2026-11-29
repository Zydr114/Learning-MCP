import {
  type McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppServices } from "../services/container.js";

export function registerMcpResources(server: McpServer, services: AppServices): void {
  server.registerResource(
    "learner-profile",
    "learning://profile",
    {
      title: "Learner Profile & Preferences",
      description: "学习者个人背景摘要、讲解风格与学习偏好配置",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(services.profile.getProfile(), null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "learning-overview",
    "learning://overview",
    {
      title: "Global Learning Overview",
      description: "个人全局学习图景：全部科目进度、遗忘统计、活跃节点与待处理测验",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(services.overview.getOverview(), null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "review-queue",
    "learning://review-queue",
    {
      title: "FSRS Review & Forgetting Queue",
      description: "FSRS 算法实时生成的遗忘预警与今日待复习知识点清单",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(
            services.fsrs.getReviewQueue({ include_upcoming: true }),
            null,
            2,
          ),
        },
      ],
    }),
  );

  const subjectTemplate = new ResourceTemplate("learning://subjects/{subjectId}", {
    list: async () => {
      const subjects = services.subject.listSubjects();
      return {
        resources: subjects.map((s) => ({
          uri: `learning://subjects/${s.id}`,
          name: s.title,
          description: `[${s.status}] ${s.category} · 节点 ${s.completed_nodes}/${s.total_nodes}`,
          mimeType: "application/json",
        })),
      };
    },
  });

  server.registerResource(
    "subject-detail",
    subjectTemplate,
    {
      title: "Subject DAG & Knowledge Points",
      description: "指定科目的完整 DAG 图、来源材料与知识点实时 FSRS 状态",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const subjectId = String(variables.subjectId ?? "");
      const detail = services.subject.getSubjectDetail(subjectId);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(detail, null, 2),
          },
        ],
      };
    },
  );
}
