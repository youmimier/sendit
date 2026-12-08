# R3-E · 未知路径中文兜底 — 交接

分支 `fix/not-found`(worktree `/home/h-youmimier/code/sendit-notfound`,基于 `origin/v2-dev` `17a46bc`)
任务书:`docs/briefs/R3-E-not-found.md`

---

## ① 改了什么

**A. 未知路径 → 中文页(兜底路由,不走错误边界)**
- `src/routes.tsx`:`AppShell` 的 children 末尾加 `{ path: '*', element: <NotFoundPage /> }`。正常渲染,控制台不会留 react-router 的英文报错日志。
- 新建 `src/pages/NotFound/index.tsx` + `NotFound.module.css`:
  - 大字 `404`(纸白 + 荧光绿硬阴影)+ 橙色贴纸「走错片场」;
  - 标题「墙上没这条线」,说明「地址打错了,或者这条线已经被删了」;
  - 把用户敲的路径原样显示出来(`你敲的是 /data`),超长路径 `overflow-wrap: anywhere`;
  - 两个出口:**回首页**(荧光绿)、**去记录**(ghost),都是 48px 高、整行宽;
  - 页面在 `AppShell` 内,底部导航还在,页尾直说「底部导航还在,想去哪点哪」。

**B. 运行时错误 → 中文兜底**
- 根路由加 `errorElement: <RouteErrorPage />`(同一文件导出)。
- 页面:大字 `!`(荧光绿 + 橙色硬阴影)+ 贴纸「手滑了」+ 标题「掉线了」+ 说明 + **回首页 / 重试**(重试 = `location.reload()`)。
- `useRouteError()` 拿错误,**只在 `import.meta.env.DEV` 打 `console.error`**,生产不打。
- 错误页渲染在 `AppShell` 之外,所以自己撑满一屏、自己留安全区(`100dvh` + `--safe-t` / `--safe-b`)。

**C. 测试**
- `src/pages/NotFound/NotFound.test.ts` 3 条(SSR `renderToString` + `MemoryRouter`,没加新依赖):
  中文兜底且不含 `Unexpected Application Error` / `404 Not Found`;两个出口都在;错误路径原样显示。

## ② 没改什么

- `public/404.html`、`vite.config.ts`(含 `base`)、`basename` 一行没动。
- `AppShell` 布局与导航、其它页面、`store/`、`lib/` 未动。
- 没加依赖。

## ③ 门禁

- `npx tsc --noEmit` → 0
- `npx vitest run` → **17 文件 357 用例全绿**(基线 16 文件 354 条 + 新增 3 条)
- `npm run build` → 通过,主包 **497.87 kB**(基线 495.55 kB,+2.3 kB,仍在 500 kB 以下),无新增 warning

## ④ 实测(生产构建 `vite preview`,375×812)

| 验收点 | 实测 |
|---|---|
| 1 `/data`、`/foo/bar` | 中文页「墙上没这条线」,页面无 `Unexpected Application Error` / `404 Not Found`;两个出口 48px,点击分别到 `/` 和 `/log` |
| 2 真实路由 | `/history` `/settings` `/report/2026-12` `/session/xyz` `/calendar` `/insights` `/videos` `/badges` `/stats` `/log` 全部正常,没掉进兜底页 |
| 3 布局 | 兜底页在 `AppShell` 内(底部导航 1 个)、按钮 48px、横向溢出 0 |
| 4 控制台 | 遍历上面 12 条路由,生产构建 **0 error / 0 warning** |
| 5 子路径 | `BASE_PATH=/sendit/ npm run build` + 子路径静态服务(未知路径回退 index.html):`/sendit/data`、`/sendit/foo/bar` 走兜底;`/sendit/history`、`/sendit/settings`、`/sendit/report/2026-12` 正常;出口跳到 `/sendit/` 和 `/sendit/log` |

截图:`/tmp/nf-data.png`(404 页)、`/tmp/nf-error3.png`(错误页)。

**错误页怎么验的**:临时加了一条 `/__boom` 抛错路由,生产构建下确认渲染「掉线了」、回首页可用,然后删掉重建(最终分支里没有这条路由)。

## ⑤ 已知限制(诚实)

- **真实运行时错误时,控制台会有 2 条 error**:一条来自 React 18 生产环境的 `reportError`,一条是 react-router 自己的 `React Router caught the following error during render`(库内 `componentDidCatch` 无条件 `console.error`)。不 patch 库消不掉;我们自己的日志只在 DEV 打。**404 路径本身是 0 error**。
- `errorElement` 渲染在 `AppShell` 之外,错误页没有底部导航(有回首页/重试两个出口)。
- 错误页生产环境不显示错误详情,排查只能靠 DEV 控制台。
- 404 页显示原始 `pathname`,超长路径会换行;未在 iOS 真机验证(桌面 Chromium 375×812)。

## ⑥ 还可以更好

1. 404 页加「最近去过」快捷入口,别只给两个按钮。
2. 错误页在 DEV 下把错误摘要渲染出来,省得开控制台。
3. 404 页埋点,统计用户最常撞错的路径(比如旧书签)。
