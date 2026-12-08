# CHANGELOG

## 0.1.0 (2026-12-08)

- 从 NovelOS 仓库整理出独立 Mini App 包，保留真实写作闭环（计划 / 写作 / 审校 / 提交）。
- 前端、Node BFF、清单与构建产物全部本地化，移除对 NovelOS apps/web 的 @web 别名依赖。
- backend-manager 改为可移植候选（同级 novelos、~/novelos、/workspace/novelos），显式无效路径仍 fail-closed；清除用户绝对路径与本机标识。
- 新增可持续测试：四组单测（含突变验证）、隔离端口 smoke（含哨兵与双突变）、真实 Python FastAPI 集成（临时库 / 隔离端口）、typecheck/build、包合同校验。
- 新增 README、.gitignore 与独立构建 / 测试脚本。
