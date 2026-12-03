# SEND IT. 岩记

抱石战绩本 + 月度战报 + 成绩海报。移动端优先的纯前端 PWA。
方案见 `docs/PLAN.md`,共享契约见 `docs/CONTRACTS.md`,**验收标准见 `docs/QUALITY.md`(必读)**,窗口任务书见 `docs/briefs/`。
截图自测工具:`docs/tools/shot.py`。

## 环境
- **Node 22 LTS**(不要用 Node 26:自带 npm 会崩)。本机已装在 `~/.local/node`,需要时:`export PATH=$HOME/.local/node/bin:$PATH`
- TypeScript 7:没有 `baseUrl`,路径别名 `@/*` → `src/*` 已在 tsconfig 配好
- 字体全部本地(`public/fonts` + `src/styles/fonts.css`),不依赖外网

## 命令
```
npm run dev         开发(--host,手机同网可访问)
npm run typecheck   tsc --noEmit
npm run build       类型检查 + 构建
npm test            vitest
```
调试数据:浏览器控制台 `__store.getState().loadDemo()` 载入演示数据。

## 并发窗口(git worktree)
```
git worktree add ../sendit-w1 -b feat/w1-design main
cd ../sendit-w1 && ln -s ../sendit/node_modules node_modules   # 共用依赖,不要重新 npm i
```
需要新依赖 → 先告知主控,由主控在 main 上统一安装。
