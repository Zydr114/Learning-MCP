import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, describe, expect, it } from "vitest";
import { startServer, type RunningServer } from "../src/index.js";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

describe("Streamable HTTP MCP server & concurrent multi-harness integration", () => {
  let running: RunningServer | undefined;
  let tmpDir: string;

  afterEach(async () => {
    if (running) {
      await running.close();
      running = undefined;
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("supports two concurrent MCP clients, full Tools/Resources/Prompts, image upload & grading", async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "learning-mcp-http-test-"));
    running = await startServer({
      host: "127.0.0.1",
      port: 0,
      dataDir: tmpDir,
      dbPath: path.join(tmpDir, "learning.db"),
      uploadsDir: path.join(tmpDir, "uploads", "quiz-images"),
    });

    const client1 = new Client({ name: "harness-antigravity", version: "1.0.0" });
    const client2 = new Client({ name: "harness-claude", version: "1.0.0" });

    const transport1 = new StreamableHTTPClientTransport(new URL(running.mcpUrl));
    const transport2 = new StreamableHTTPClientTransport(new URL(running.mcpUrl));

    await client1.connect(transport1);
    await client2.connect(transport2);

    try {
      // 1. Verify Tools, Resources, Prompts exposed identically to both harnesses
      const tools = await client1.listTools();
      expect(tools.tools.length).toBe(17);

      const resources = await client2.listResources();
      expect(resources.resources.map((r) => r.uri)).toContain("learning://overview");
      expect(resources.resources.map((r) => r.uri)).toContain("learning://profile");
      expect(resources.resources.map((r) => r.uri)).toContain("learning://review-queue");

      const prompts = await client1.listPrompts();
      expect(prompts.prompts.map((p) => p.name)).toEqual(
        expect.arrayContaining([
          "plan-new-subject",
          "teach-node",
          "review-session",
          "grade-submitted-quiz",
        ]),
      );

      // Verify every prompt works cleanly with zero arguments (e.g. IDE slash menu invocation)
      for (const promptName of [
        "plan-new-subject",
        "teach-node",
        "review-session",
        "grade-submitted-quiz",
      ]) {
        const promptRes = await client1.getPrompt({ name: promptName, arguments: {} });
        expect(promptRes.messages.length).toBeGreaterThan(0);
      }

      // 2. Client 1 creates a subject and starts node 1
      const createRes = await client1.callTool({
        name: "create_subject",
        arguments: {
          title: "Rust 核心编程",
          description: "从所有权到异步并发",
          category: "编程语言",
          mastery_threshold: "familiar",
          tags: ["rust", "systems"],
          materials: [
            {
              title: "The Rust Programming Language",
              material_type: "book",
              location: "https://doc.rust-lang.org/book/",
              chapter_ref: "Ch 4",
              summary: "官方红皮书",
              node_key: "ownership",
            },
          ],
          nodes: [
            {
              key: "ownership",
              title: "所有权与借用",
              description: "理解 Move、Borrow 与生命周期基础",
              learning_objectives: ["掌握不可变与可变借用规则"],
              estimated_minutes: 60,
              prerequisites: [],
              knowledge_points: [
                { title: "所有权转移 (Move)", summary: "", tags: ["memory"] },
                { title: "借用检查规则", summary: "", tags: ["memory"] },
              ],
            },
            {
              key: "lifetimes",
              title: "生命周期标注",
              description: "理解显式生命周期参数",
              learning_objectives: [],
              estimated_minutes: 50,
              prerequisites: ["ownership"],
              knowledge_points: [
                { title: "函数签名生命周期省略规则", summary: "", tags: [] },
              ],
            },
          ],
        },
      });
      expect(createRes.isError).toBeFalsy();
      const createdSubject = JSON.parse(
        (createRes.content as Array<{ type: string; text: string }>)[0]!.text,
      );
      const node1 = createdSubject.nodes[0];
      const [kp1, kp2] = node1.knowledge_points;

      const startRes = await client1.callTool({
        name: "start_node",
        arguments: { node_id: node1.id },
      });
      expect(startRes.isError).toBeFalsy();

      // 3. Client 1 creates a quiz
      const quizCreateRes = await client1.callTool({
        name: "create_quiz",
        arguments: {
          subject_id: createdSubject.id,
          node_id: node1.id,
          title: "所有权与借用检测",
          instructions: "可拍照上传内存布局草图",
          quiz_type: "node_assessment",
          questions: [
            {
              question_type: "true_false",
              prompt_markdown: "同一作用域内可以同时存在多个不可变引用和一个可变引用。",
              reference_answer: false,
              grading_rubric: "借用互斥规则",
              knowledge_point_ids: [kp2.id],
            },
            {
              question_type: "short_answer",
              prompt_markdown: "解释 `let s2 = s1;` 对 `String` 发生了什么，可附草图。",
              reference_answer: "栈上指针/长度/容量浅拷贝，s1 失效（Move）",
              grading_rubric: "区分栈头与堆数据",
              knowledge_point_ids: [kp1.id],
            },
          ],
        },
      });
      const quizCreated = JSON.parse(
        (quizCreateRes.content as Array<{ type: string; text: string }>)[0]!.text,
      );

      // 4. Web Dashboard fetches quiz, uploads handwritten image, submits answers via REST API
      const webQuizResp = await fetch(`${running.baseUrl}/api/quizzes/${quizCreated.quiz_id}`);
      expect(webQuizResp.status).toBe(200);
      const webQuiz = (await webQuizResp.json()) as {
        id: string;
        questions: Array<{ id: string; reference_answer?: unknown }>;
      };
      expect(webQuiz.questions[0]!.reference_answer).toBeUndefined();

      const q1Id = webQuiz.questions[0]!.id;
      const q2Id = webQuiz.questions[1]!.id;

      const form = new FormData();
      form.append("image", new Blob([TINY_PNG], { type: "image/png" }), "memory-layout.png");
      const uploadResp = await fetch(
        `${running.baseUrl}/api/quizzes/${quizCreated.quiz_id}/questions/${q2Id}/images`,
        { method: "POST", body: form },
      );
      expect(uploadResp.status).toBe(201);

      const submitResp = await fetch(
        `${running.baseUrl}/api/quizzes/${quizCreated.quiz_id}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answers: [
              { question_id: q1Id, answer: false, confidence: "confident", user_note: "" },
              { question_id: q2Id, answer: "堆内存不复制，所有权转移给 s2", confidence: "confident", user_note: "" },
            ],
          }),
        },
      );
      expect(submitResp.status).toBe(200);

      // 5. Client 2 (a different harness!) retrieves submission including native MCP image block
      const subRes = await client2.callTool({
        name: "get_quiz_submission",
        arguments: { quiz_id: quizCreated.quiz_id, include_images: true },
      });
      expect(subRes.isError).toBeFalsy();
      const blocks = subRes.content as Array<{ type: string; mimeType?: string; data?: string }>;
      const imageBlocks = blocks.filter((b) => b.type === "image");
      expect(imageBlocks).toHaveLength(1);
      expect(imageBlocks[0]!.mimeType).toBe("image/png");
      expect(imageBlocks[0]!.data).toBe(TINY_PNG.toString("base64"));

      // 6. Client 2 grades quiz & completes node
      const gradeRes = await client2.callTool({
        name: "grade_quiz",
        arguments: {
          quiz_id: quizCreated.quiz_id,
          overall_feedback: "概念准确，内存图清晰。",
          question_grades: [
            { question_id: q1Id, verdict: "correct", feedback: "正确" },
            { question_id: q2Id, verdict: "correct", feedback: "准确区分栈头与堆数据" },
          ],
          knowledge_point_ratings: [
            { knowledge_point_id: kp1.id, mastery_level: "mastered", notes: "清晰" },
            { knowledge_point_id: kp2.id, mastery_level: "mastered", notes: "准确" },
          ],
        },
      });
      expect(gradeRes.isError).toBeFalsy();

      const completeRes = await client2.callTool({
        name: "complete_node",
        arguments: { node_id: node1.id },
      });
      expect(completeRes.isError).toBeFalsy();
      const completedPayload = JSON.parse(
        (completeRes.content as Array<{ type: string; text: string }>)[0]!.text,
      );
      expect(completedPayload.newly_unlocked_nodes).toHaveLength(1);
      expect(completedPayload.newly_unlocked_nodes[0].title).toBe("生命周期标注");

      // 7. Read dynamic subject resource
      const subjResource = await client1.readResource({
        uri: `learning://subjects/${createdSubject.id}`,
      });
      const subjText = (subjResource.contents[0] as { text: string }).text;
      expect(JSON.parse(subjText).completed_nodes).toBe(1);
    } finally {
      await transport1.close();
      await transport2.close();
    }
  });
});
