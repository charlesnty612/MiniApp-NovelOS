# MiniApp-NovelOS

NovelOS 小说写作工作台的**独立 Mini App 包**。

本仓库只承载工作台前端与 Node BFF；**小说业务判定、工作流编排与 SQLite 主库始终由 NovelOS 后端负责**。本仓库不是 NovelOS 的替代品，也不包含任何小说正文、人物或设定数据。

## 定位与边界

- 这是 NovelOS 的伴随写作界面：计划 → 写作 → 审校 → 提交，以及草稿版本、冲突处理、导出。
- 创作内容由 **MCode 宿主已配置的模型**生成；Mini App 不另配模型、不读密钥、不落盘凭据。
- 后端未运行时，Mini App 可用项目目录内 .venv 的 Python 自动启动 FastAPI；只清理自己启动的进程。
- 显式配置的后端路径无效时 **fail-closed**（明确失败，不回退到别的目录）。

## 运行前提

- Node.js **24**（或 23.6+；22.6–23.5 需 `--experimental-strip-types`）。
- 一个可用的 **NovelOS 本地仓库**（含 packages/core/api/main.py 与 .venv），用于提供真实后端。
- 在 MCode 桌面端作为 Mini App 运行时，宿主提供 Agent API 与生命周期；不需要本地起后端（会自动托管）。

后端项目根目录按以下顺序检测：

1. UI「后端设置」保存的路径；
2. 环境变量 `NOVELOS_PROJECT_ROOT`；
3. 与本包**同级**的 `novelos` 目录（`<本包上级>/novelos`）；
4. `~/novelos` 与 `/workspace/novelos`。

本仓库不含任何用户绝对路径或私人标识；同级候选只是本机并排放置时的便利，不是发布内容的一部分。

## 安装与构建

```bash
cd app
npm install
cd ..
npm run typecheck
npm run build
```

构建产物写入 `miniapp/client/`（已入库，宿主发布时不安装依赖、不现场构建）。

## 脚本

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run build` | 构建前端到 `miniapp/client/` |
| `npm test` | 四组单元测试（含突变验证） |
| `npm run test:smoke` | Node BFF 冒烟（mock 上游，隔离端口，含哨兵防打错后端） |
| `npm run test:contract` | Mini App 包合同校验 |
| `npm run test:integration` | 真实 Python FastAPI 集成（临时库 / 隔离端口） |

## 测试说明

- **单元测试**：后端生命周期（复用/启动/失败/重试/并发/清理/日志脱敏）、显式路径 fail-closed、宿主模型内容适配 fail-closed、前端错误解析。每组都带突变验证：把修复改回缺陷版，测试必须变红。
- **冒烟测试**：把 Node 载荷复制到临时目录，仅把上游端口常量换成独立端口，并用 health version 哨兵确认 BFF 连到 mock 而不是既有后端；核心响应（summary / aggregate / dirty / save / stale）全部有 HTTP 状态与内容断言。
- **真实 Python 集成**：从同级 NovelOS 源码用临时 SQLite 与隔离端口启动真实 FastAPI，BFF 指向它，验证真实项目/章节 API 经 BFF 可用、PLANNED 章节保存被真实状态机拒绝。可用 `NOVELOS_ROOT` 指定其它 NovelOS 路径；找不到时输出 SKIP 而非失败。
- 所有测试**不触碰 18081 上的既有后端**，不读写任何小说数据，不调用付费模型。

## 包结构

```
app/                 前端源码与构建配置（React + TypeScript + Vite）
miniapp/node/        Node BFF：代理/聚合/SSE/生命周期/宿主模型编排
miniapp/client/      构建产物（发布载荷）
miniapp/miniapp.json Mini App 运行时清单
.minimax-plugin/     MCode 插件清单与图标
*.mjs                可持续测试与校验脚本（仓库根）
```

## 隐私

公开前已清除私人绝对路径、用户名、内部任务/会话标识与任何令牌密钥；测试中的 `fake` 路径均为合成值。运行时数据（prefs / dirty / backend-config / 脱敏审计）只落在宿主提供的 dataDir，不入库。

## 许可

原 NovelOS 项目未随包提供可沿用的明确许可证，本仓库不自行编造 LICENSE；如需开源许可，请由权利人在后续提交中明确指定。
