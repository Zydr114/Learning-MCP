# Learning-MCP

一个本地常驻运行、标准化的个人学习 **MCP (Model Context Protocol)** 服务器（**纯数据与算法维护层，不含 LLM**），用于为任意接入的 Agent Harness（Antigravity、Claude Code / Desktop、Cursor 等）提供统一的个人知识图景、学习偏好、DAG 课程推进、**FSRS** 间隔重复遗忘调度，以及一个遵循 **Material Design 3** 规范的持久化 Web Dashboard（含沉浸式测验作答与手写草稿上传）。

---

## 核心特性

- **多 Harness 无缝并发挂载**：基于官方 `@modelcontextprotocol/sdk` 实现标准 **Streamable HTTP**（`/mcp`），暴露完整三件套（**17 Tools + 4 Resources + 4 内置教学/规划 Prompts**），支持多个 Agent 客户端同时连接。
- **DAG 知识图谱与顺序推进**：
  - 按科目存储，每个科目由有向无环图（DAG）构成，节点按前置依赖严格解锁（`locked` → `available` → `in_progress` → `completed`）；
  - 节点内包含最小粒度**知识点**，支持以知识点为单位精细复习、以节点为单位顺序推进；
  - 支持学习中途安全动态演化 DAG（事务内防成环检测、保护已完成节点历史、自动重算解锁状态）。
- **FSRS 遗忘算法 + 严格 5 级掌握度**：
  - 采用 `ts-fsrs` 实时计算每个知识点的记忆留存率 $R(t)$、稳定性 $S$、难度 $D$，自动生成按紧急度排序的复习与遗忘预警清单；
  - 5 级打分（`完全不熟悉` / `了解` / `熟悉` / `掌握` / `完全掌握`）与 FSRS 精准联动，科目完结后仍持续追踪复习，归档后停止推送。
- **Web Dashboard（Material Design 3）与测验闭环**：
  - React 19 + Vite + MUI v7 深度定制 MD3 Tonal 主题（亮/暗色切换、零霓虹色、零渐变色）；
  - 交互式 DAG 图谱（`@xyflow/react` + `@dagrejs/dagre`）、FSRS 衰减曲线可视化、学习者偏好编辑；
  - Agent 出题 → 网页端全题型作答（单选/多选/判断/填空/简答/代码、Markdown + KaTeX 公式 + 代码高亮、每题信心标记与困惑备注、支持拖拽/粘贴手写草稿拍照上传）→ 异步交卷并一键复制回话指令 → Agent 拉取答卷（含原生 MCP 图像块）统一严格批改并更新 FSRS。
- **零编译持久化存储**：直接利用 Node.js 内置 `node:sqlite`（WAL 模式），数据默认存放于 `~/.local/share/learning-mcp/`（与代码仓库解耦，支持 `LEARNING_MCP_DATA_DIR` 自定义）。

---

## 环境要求与快速启动

- **Node.js**: `>= 22.13.0`（推荐 Node 24/26，原生支持 `node:sqlite`）
- **pnpm**: `>= 10`

```bash
# 1. 安装依赖
pnpm install

# 2. 全量构建（shared -> web 静态资源 -> server）
pnpm build

# 3. 启动本地单进程服务（同时提供 Streamable HTTP MCP 与 Web Dashboard）
pnpm start
```

启动后默认地址：
- **Web Dashboard**: `http://127.0.0.1:8765`
- **Streamable HTTP MCP 端点**: `http://127.0.0.1:8765/mcp`
- **健康检查**: `http://127.0.0.1:8765/api/health`

### 开发模式

```bash
# 终端 1：后端热重载
pnpm dev:server

# 终端 2：前端 Vite 开发服务器（自动代理 /api 和 /mcp 到 127.0.0.1:8765）
pnpm dev:web
```

---

## Linux 本地后台常驻（免 `sudo`）

在支持 systemd 的 Linux（如 CachyOS / Arch / Ubuntu）上，可一键生成用户级常驻服务：

```bash
# 可选：指定自定义数据目录或端口，例如存到数据盘
LEARNING_MCP_DATA_DIR=/mnt/Data/learning-mcp-data pnpm run setup:systemd

# 启用并立即后台运行（无需 sudo）
systemctl --user daemon-reload
systemctl --user enable --now learning-mcp.service
systemctl --user status learning-mcp.service
```

---

## 环境变量配置

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `LEARNING_MCP_HOST` | `127.0.0.1` | 监听地址（推荐保持本机回环） |
| `LEARNING_MCP_PORT` | `8765` | HTTP 与 MCP 共用端口 |
| `LEARNING_MCP_DATA_DIR` | `~/.local/share/learning-mcp` | SQLite 数据库与测验上传图片存放目录 |
| `LEARNING_MCP_PUBLIC_URL` | `http://<host>:<port>` | 返回给 Agent 的 Web Dashboard 链接前缀 |
| `LEARNING_MCP_TOKEN` | *(空)* | 可选：设置后 `/mcp` 与 `/api/*` 均校验 `Authorization: Bearer <token>` |

---

## 多 Harness 挂载配置示例

由于本服务采用标准 **Streamable HTTP MCP**，任意支持 HTTP MCP 的客户端只需指向 `http://127.0.0.1:8765/mcp` 即可共享同一份学习状态：

### Antigravity / 通用 `mcp_config.json`

```json
{
  "mcpServers": {
    "learning-mcp": {
      "serverUrl": "http://127.0.0.1:8765/mcp"
    }
  }
}
```

### Claude Code

```bash
claude mcp add --transport http learning-mcp http://127.0.0.1:8765/mcp
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "learning-mcp": {
      "url": "http://127.0.0.1:8765/mcp"
    }
  }
}
```

*(若启用了 `LEARNING_MCP_TOKEN`，在对应客户端的 `headers` 中添加 `"Authorization": "Bearer <your-token>"` 即可。)*

---

## MCP 能力一览

### Tools（17 个）
- **全局与画像**：`get_learning_overview`、`get_learner_profile`、`update_learner_profile`
- **科目与 DAG**：`list_subjects`、`get_subject_detail`、`create_subject`、`update_subject`、`mutate_subject_dag`
- **节点推进**：`start_node`、`complete_node`
- **测验闭环**：`create_quiz`、`list_quizzes`、`get_quiz_submission`、`grade_quiz`
- **复习与遗忘**：`get_review_queue`、`get_knowledge_point_history`、`record_knowledge_review`

### Resources（4 类）
- `learning://profile`
- `learning://overview`
- `learning://review-queue`
- `learning://subjects/{subjectId}`

### 内置工作流 Prompts（4 个）
- `plan-new-subject`：多轮追问 + 材料调研规划新科目 DAG
- `teach-node`：单节点教学 + Web 出题 + 严格阅卷 + 解锁下节点
- `review-session`：基于 FSRS 遗忘预警队列组织高效复习
- `grade-submitted-quiz`：严格 5 级掌握度阅卷标尺（结合信心标记与手写草稿）

---

## 测试与验证

```bash
pnpm typecheck
pnpm build
pnpm test
```
