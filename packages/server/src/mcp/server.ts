import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppServices } from "../services/container.js";
import { registerMcpPrompts } from "./prompts.js";
import { registerMcpResources } from "./resources.js";
import { registerMcpTools } from "./tools.js";

export function createLearningMcpServer(services: AppServices): McpServer {
  const server = new McpServer(
    {
      name: "learning-mcp",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
      instructions:
        "Learning-MCP 是一个本地个人学习状态、DAG 知识图谱、FSRS 遗忘排程与 Web 测验数据维护服务（不含 LLM）。新对话建议先调用 get_learning_overview 了解用户知识全貌、待批改测验与今日复习队列；教学与批改严格遵守 5 级掌握度标准（unfamiliar / aware / familiar / mastered / expert）。",
    },
  );

  registerMcpTools(server, services);
  registerMcpResources(server, services);
  registerMcpPrompts(server, services);

  return server;
}
