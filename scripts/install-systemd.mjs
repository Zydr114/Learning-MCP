#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(__dirname, "..");
const templatePath = path.join(repoDir, "deploy", "learning-mcp.service.template");
const serverEntry = path.join(repoDir, "packages", "server", "dist", "index.js");

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--print") || args.has("--dry-run");

const xdgDataHome =
  process.env.XDG_DATA_HOME && process.env.XDG_DATA_HOME.trim() !== ""
    ? process.env.XDG_DATA_HOME.trim()
    : path.join(os.homedir(), ".local", "share");

const dataDir =
  process.env.LEARNING_MCP_DATA_DIR?.trim() || path.join(xdgDataHome, "learning-mcp");
const host = process.env.LEARNING_MCP_HOST?.trim() || "127.0.0.1";
const port = process.env.LEARNING_MCP_PORT?.trim() || "8765";

if (!fs.existsSync(serverEntry)) {
  console.warn(
    `[warn] Built server entrypoint not found at ${serverEntry}. Run "pnpm build" before enabling the service.`,
  );
}

const template = fs.readFileSync(templatePath, "utf8");
const rendered = template
  .replaceAll("{{REPO_DIR}}", repoDir)
  .replaceAll("{{NODE_BIN}}", process.execPath)
  .replaceAll("{{SERVER_ENTRY}}", serverEntry)
  .replaceAll("{{HOST}}", host)
  .replaceAll("{{PORT}}", port)
  .replaceAll("{{DATA_DIR}}", dataDir);

if (dryRun) {
  process.stdout.write(rendered);
  process.exit(0);
}

const targetDir = path.join(os.homedir(), ".config", "systemd", "user");
const targetFile = path.join(targetDir, "learning-mcp.service");
fs.mkdirSync(targetDir, { recursive: true });
fs.writeFileSync(targetFile, rendered, "utf8");

console.log(`Generated systemd user unit: ${targetFile}`);
console.log("");
console.log("Run the following commands (no sudo required) to start & enable on login:");
console.log("  systemctl --user daemon-reload");
console.log("  systemctl --user enable --now learning-mcp.service");
console.log("  systemctl --user status learning-mcp.service");
