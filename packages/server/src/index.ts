import type http from "node:http";
import { loadConfig, type ServerConfig } from "./config.js";
import { openDatabase } from "./db/connection.js";
import { runMigrations } from "./db/migrations.js";
import { createApp } from "./http/app.js";
import { createAppServices } from "./services/container.js";

export interface RunningServer {
  server: http.Server;
  config: ServerConfig;
  baseUrl: string;
  mcpUrl: string;
  close: () => Promise<void>;
}

export async function startServer(
  overrides: Partial<ServerConfig> = {},
): Promise<RunningServer> {
  const initialConfig = loadConfig(overrides);
  const dbCtx = openDatabase(initialConfig.dbPath);
  runMigrations(dbCtx);

  const services = createAppServices(dbCtx, initialConfig);
  const { app, mcpMount } = createApp(services);

  const server = await new Promise<http.Server>((resolve, reject) => {
    const s = app.listen(initialConfig.port, initialConfig.host, () => resolve(s));
    s.on("error", reject);
  });

  const addr = server.address();
  const actualPort =
    addr && typeof addr === "object" ? addr.port : initialConfig.port;

  // Update publicBaseUrl when ephemeral port (0) is used
  if (initialConfig.port === 0) {
    const hostDisplay =
      initialConfig.host === "0.0.0.0" ? "127.0.0.1" : initialConfig.host;
    services.config.port = actualPort;
    services.config.publicBaseUrl = `http://${hostDisplay}:${actualPort}`;
  }

  const baseUrl = services.config.publicBaseUrl;
  const mcpUrl = `${baseUrl}/mcp`;

  const close = async () => {
    await mcpMount.closeAllSessions();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    dbCtx.close();
  };

  return {
    server,
    config: services.config,
    baseUrl,
    mcpUrl,
    close,
  };
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isMainModule) {
  startServer()
    .then((running) => {
      console.log(`[learning-mcp] Server listening at ${running.baseUrl}`);
      console.log(`[learning-mcp] Streamable HTTP MCP endpoint: ${running.mcpUrl}`);
      console.log(`[learning-mcp] Data directory: ${running.config.dataDir}`);
      if (running.config.authToken) {
        console.log("[learning-mcp] Bearer token authentication: ENABLED");
      }

      const shutdown = async (signal: string) => {
        console.log(`\n[learning-mcp] Received ${signal}, shutting down cleanly...`);
        try {
          await running.close();
        } finally {
          process.exit(0);
        }
      };

      process.on("SIGINT", () => void shutdown("SIGINT"));
      process.on("SIGTERM", () => void shutdown("SIGTERM"));
    })
    .catch((err) => {
      console.error("[learning-mcp] Failed to start server:", err);
      process.exit(1);
    });
}
