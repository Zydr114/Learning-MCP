import crypto from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { Router, type Request, type Response } from "express";
import type { AppServices } from "../services/container.js";
import { createLearningMcpServer } from "./server.js";

interface McpSession {
  server: McpServer;
  transport: StreamableHTTPServerTransport;
  createdAt: number;
}

export interface McpHttpMount {
  router: Router;
  getActiveSessionCount: () => number;
  closeAllSessions: () => Promise<void>;
}

export function createMcpHttpRouter(services: AppServices): McpHttpMount {
  const router = Router();
  const sessions = new Map<string, McpSession>();

  const extractSessionId = (req: Request): string | undefined => {
    const raw = req.headers["mcp-session-id"];
    if (Array.isArray(raw)) return raw[0];
    return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined;
  };

  router.post("/", async (req: Request, res: Response) => {
    try {
      const sessionId = extractSessionId(req);

      if (sessionId) {
        const existing = sessions.get(sessionId);
        if (!existing) {
          res.status(404).json({
            jsonrpc: "2.0",
            error: {
              code: -32001,
              message: `Unknown or expired MCP session: ${sessionId}`,
            },
            id: null,
          });
          return;
        }
        await existing.transport.handleRequest(req, res, req.body);
        return;
      }

      if (!isInitializeRequest(req.body)) {
        res.status(400).json({
          jsonrpc: "2.0",
          error: {
            code: -32000,
            message: "Bad Request: No valid mcp-session-id provided for non-initialize request.",
          },
          id: null,
        });
        return;
      }

      const mcpServer = createLearningMcpServer(services);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => crypto.randomUUID(),
        onsessioninitialized: (newSessionId) => {
          sessions.set(newSessionId, {
            server: mcpServer,
            transport,
            createdAt: Date.now(),
          });
        },
      });

      transport.onclose = () => {
        if (transport.sessionId) {
          sessions.delete(transport.sessionId);
        }
      };

      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: error instanceof Error ? error.message : "Internal MCP server error",
          },
          id: null,
        });
      }
    }
  });

  router.get("/", async (req: Request, res: Response) => {
    const sessionId = extractSessionId(req);
    if (!sessionId) {
      res.status(400).json({
        error: "BAD_REQUEST",
        message: "Missing mcp-session-id header.",
      });
      return;
    }
    const session = sessions.get(sessionId);
    if (!session) {
      res.status(404).json({
        error: "SESSION_NOT_FOUND",
        message: `Unknown or expired MCP session: ${sessionId}`,
      });
      return;
    }
    await session.transport.handleRequest(req, res);
  });

  router.delete("/", async (req: Request, res: Response) => {
    const sessionId = extractSessionId(req);
    if (!sessionId) {
      res.status(400).json({
        error: "BAD_REQUEST",
        message: "Missing mcp-session-id header.",
      });
      return;
    }
    const session = sessions.get(sessionId);
    if (!session) {
      res.status(404).json({
        error: "SESSION_NOT_FOUND",
        message: `Unknown or expired MCP session: ${sessionId}`,
      });
      return;
    }
    await session.transport.handleRequest(req, res);
    sessions.delete(sessionId);
  });

  return {
    router,
    getActiveSessionCount: () => sessions.size,
    closeAllSessions: async () => {
      const closing: Promise<void>[] = [];
      for (const [id, session] of sessions.entries()) {
        sessions.delete(id);
        closing.push(
          session.transport.close().catch(() => undefined),
        );
      }
      await Promise.all(closing);
    },
  };
}
