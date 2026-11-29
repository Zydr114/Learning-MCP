import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../errors.js";
import { createMcpHttpRouter, type McpHttpMount } from "../mcp/http-transport.js";
import type { AppServices } from "../services/container.js";
import { createApiRouter } from "./routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveWebDistDir(explicitDir: string | null): string | null {
  const candidates = [
    explicitDir,
    // When running compiled dist/http/app.js
    path.resolve(__dirname, "../../../web/dist"),
    // When running via tsx src/http/app.ts
    path.resolve(__dirname, "../../../web/dist"),
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.html"))) {
      return dir;
    }
  }
  return null;
}

export interface CreatedApp {
  app: Express;
  mcpMount: McpHttpMount;
  webDistDir: string | null;
}

export function createApp(services: AppServices): CreatedApp {
  const app = express();
  app.disable("x-powered-by");

  app.use(express.json({ limit: "4mb" }));

  // Optional Bearer token authentication for /mcp and /api
  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const token = services.config.authToken;
    if (!token) {
      next();
      return;
    }
    const header = req.headers.authorization;
    if (header === `Bearer ${token}`) {
      next();
      return;
    }
    res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Invalid or missing Bearer token.",
    });
  };

  const mcpMount = createMcpHttpRouter(services);
  app.use("/mcp", requireAuth, mcpMount.router);

  const apiRouter = createApiRouter(services, mcpMount.getActiveSessionCount);
  app.use("/api", requireAuth, apiRouter);

  const webDistDir = resolveWebDistDir(services.config.webDistDir);
  if (webDistDir) {
    app.use(express.static(webDistDir));
    app.get(/^(?!\/api(?:\/|$)|\/mcp(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(webDistDir, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.type("text/plain").send(
        "Learning-MCP server is running. Web dashboard build not found; run `pnpm build` or start Vite dev server.",
      );
    });
  }

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Request validation failed.",
        details: err.issues,
      });
      return;
    }
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error: "UPLOAD_ERROR",
        message: err.message,
      });
      return;
    }

    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({
      error: "INTERNAL_ERROR",
      message,
    });
  });

  return { app, mcpMount, webDistDir };
}
