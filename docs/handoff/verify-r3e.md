# R3-E 验收记录(主控独立复验)

- 分支:`fix/not-found` @ `c1ca1e6`(基于 `origin/v2-dev` `17a46bc`)
- 合并:`v2-dev` `534632f`(由 `sendit-21` 合并;本窗口独立复验后确认可合)
- 复验方式:从 `origin/fix/not-found` 新建干净 worktree(`/tmp/verify-notfound`),不信任执行窗口的本地状态
- 结论:**通过,无需返工**

## 1. 改动审查

`git diff origin/v2-dev...origin/fix/not-found`:5 文件 +287 行,全部在允许范围内。

- `src/routes.tsx`:+5 行,`path:'*'` 兜底路由 + 根路由 `errorElement`;
- `src/pages/NotFound/`:新页 + CSS + 3 条 SSR 测试;
- `docs/handoff/v3-not-found.md`:交接文档。

`public/404.html`、`vite.config.ts`、`basename`、`AppShell`、`store/`、`lib/` 均未改动(逐文件核对 diff)。

## 2. 门禁(干净 worktree)

| 项 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 17 文件 357 用例全绿(基线 354 + 3) |
| `npm run build` | 通过,主包 497.87 kB(基线 495.55,+2.3,<500),无新增 warning |

合并后 `v2-dev` `534632f` 再跑一遍:tsc 0、357 用例、497.87 kB,同样全绿。

## 3. 浏览器实测(生产构建,375×812 与 390×844 各一遍)

| 验收点 | 结果 |
|---|---|
| `/data`、`/foo/bar` | 中文页「墙上没这条线」;无 `Unexpected Application Error` / `404 Not Found`;两个出口 48px;底部导航 1 个;横向溢出 0 |
| 出口 | 回首页 → `/`;去记录 → `/log` |
| 真实路由 | `/history` `/settings` `/report/2026-12` `/session/xyz` `/calendar` `/insights` `/videos` `/badges` `/stats` `/log` `/` 全部正常,没掉兜底 |
| 控制台 | 遍历 12 条路由,生产构建 0 error / 0 warning |
| 子路径 | `BASE_PATH=/sendit/` 构建 + 子路径静态服务(未知路径回退 index.html):`/sendit/data`、`/sendit/foo/bar` 走兜底;`/sendit/history` 等正常;出口到 `/sendit/`、`/sendit/log`;控制台 0 |

## 4. 运行时错误兜底(临时 `/__boom` 路由验证,验完删除)

- 渲染「掉线了」,回首页/重试均 48px,回首页可用,横向溢出 0。
- **控制台有 2 条 error**:React 18 生产环境的 `reportError` + react-router 自己的 `React Router caught the following error during render`(库内 `componentDidCatch` 无条件打)。不 patch 库消不掉;我们自己的日志只在 `import.meta.env.DEV` 打。**404 路径本身 0 error**,符合任务书要求。
- 执行窗口在交接文档里如实写了这一点,不算隐瞒。

## 5. 已知限制(接受)

- `errorElement` 渲染在 `AppShell` 之外,错误页没有底部导航(有回首页/重试两个出口)。
- 错误页生产环境不显示错误详情,排查靠 DEV 控制台。
- 未在 iOS 真机验证(桌面 Chromium 375×812 / 390×844)。

## 6. 截图

`/tmp/verify-nf-375.png`(404 页)、`/tmp/verify-nf-error.png`(错误页)。
