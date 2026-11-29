import os from "node:os";
import path from "node:path";

export interface ServerConfig {
  host: string;
  port: number;
  dataDir: string;
  dbPath: string;
  uploadsDir: string;
  publicBaseUrl: string;
  authToken: string | null;
  webDistDir: string | null;
}

export function resolveDataDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.LEARNING_MCP_DATA_DIR && env.LEARNING_MCP_DATA_DIR.trim() !== "") {
    return path.resolve(env.LEARNING_MCP_DATA_DIR.trim());
  }
  const xdgDataHome = env.XDG_DATA_HOME && env.XDG_DATA_HOME.trim() !== ""
    ? env.XDG_DATA_HOME.trim()
    : path.join(os.homedir(), ".local", "share");
  return path.join(xdgDataHome, "learning-mcp");
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const host = overrides.host ?? process.env.LEARNING_MCP_HOST ?? "127.0.0.1";
  const parsedPort = overrides.port ?? Number(process.env.LEARNING_MCP_PORT ?? "8765");
  const port = Number.isFinite(parsedPort) && parsedPort >= 0 ? parsedPort : 8765;
  const dataDir = overrides.dataDir ?? resolveDataDir();
  const dbPath = overrides.dbPath ?? path.join(dataDir, "learning.db");
  const uploadsDir = overrides.uploadsDir ?? path.join(dataDir, "uploads", "quiz-images");
  const defaultBaseUrl = `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${port}`;
  const publicBaseUrl = (
    overrides.publicBaseUrl ??
    process.env.LEARNING_MCP_PUBLIC_URL ??
    defaultBaseUrl
  ).replace(/\/+$/, "");
  const rawToken = overrides.authToken ?? process.env.LEARNING_MCP_TOKEN ?? "";
  const authToken = rawToken.trim() !== "" ? rawToken.trim() : null;
  const webDistDir = overrides.webDistDir ?? process.env.LEARNING_MCP_WEB_DIST ?? null;

  return {
    host,
    port,
    dataDir,
    dbPath,
    uploadsDir,
    publicBaseUrl,
    authToken,
    webDistDir,
  };
}
