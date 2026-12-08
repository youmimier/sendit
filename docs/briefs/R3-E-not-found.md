# R3-E · 未知路径不再甩英文报错页

**分支**:`fix/not-found`(自己的 worktree,基于 `origin/v2-dev`,不要占 `/home/h-youmimier/code/sendit`)
**来源**:线上实测发现(`docs/handoff/MASTER-HANDOFF.md` §1,2026-12-07)

---

## 0. 现象

线上 `https://youmimier.github.io/sendit/` 输入一个不存在的路径(例如 `/sendit/data`、`/sendit/foo`),页面渲染的是 react-router 默认的**英文**错误页:

```
Unexpected Application Error!
404 Not Found
```

对一个全中文的 App 来说,这是用户能直接撞上的最难看的一屏:英文、没有出口、不知道该怎么办。

## 1. 要求

### A. 未知路径 → 中文页,带出口

1. 在 `src/routes.tsx` 的 `AppShell` children 末尾加**兜底路由** `{ path: '*', element: <NotFoundPage /> }`。**优先用兜底路由而不是只靠 `errorElement`** —— 兜底路由是正常渲染,不会走错误边界,也就不会在控制台留下 react-router 的错误日志。
2. 页面内容(中文,风格对齐 `docs/QUALITY.md` §2):
   - 一句人话说明:这条路径不存在(别写 "404 Not Found" 当标题,可以当小字角标);
   - **两个出口**:「回首页」「去记录」,都是 ≥44px 的按钮;
   - 不要放"请联系管理员"这种用户做不到的事。
3. 页面在 `AppShell` 内渲染(底部导航还在),用户不会被困住。

### B. 运行时错误也要有中文兜底

1. 给根路由加 `errorElement`,渲染同一套中文错误页(文案可以不同:比如「这一页出了点问题」+「回首页」+「重试」)。
2. **不要吞掉错误**:`errorElement` 里用 `useRouteError()` 拿到错误,在**开发环境**打到控制台(`import.meta.env.DEV`),生产环境不打——生产环境控制台必须保持 0 error(QUALITY.md 的硬要求)。

### C. 别把深链回退搞坏

`DEPLOY.md` §29 说明:GitHub Pages 直接访问子路径会返回 HTTP 404 但由 `404.html` 回退渲染,这是**有意的**。你的改动**不许**动 `public/404.html`、`vite.config.ts` 的 base、或 `basename`。改完要确认 `/sendit/history` 这类真实路由**仍然正常**(不是掉进兜底页)。

## 2. 允许改 / 不许改

**允许**:`src/routes.tsx`、新建 `src/pages/NotFound/*`(组件 + module.css)、对应测试、`docs/handoff/v3-not-found.md`(新建)。
**不许**:`public/404.html`、`vite.config.ts`、`AppShell` 的布局与导航、其它页面、`store/`、`lib/`。

## 3. 门禁与验收

**门禁**:`tsc --noEmit` 0;`npm test` 全绿(基线 16 文件 354 用例);`npm run build` 通过且**不新增 warning**(主包当前 495.55 kB,别顶回 500 kB 以上)。

**我会亲自复测**(生产构建 + `vite preview --bypass-lock`,375×812):
1. `/data`、`/foo/bar` → 中文页,页面上**没有任何英文报错文案**,两个出口都能用;
2. `/history`、`/settings`、`/report/<当月>` 等真实路由**仍然正常**,没掉进兜底页;
3. 兜底页在 `AppShell` 内(底部导航可见)、按钮 ≥44px、无横向溢出;
4. **控制台 0 error / 0 warning**(生产构建);
5. 子路径部署形态也要验:用 `BASE_PATH=/sendit/ npm run build` 构建一次,确认 `/sendit/data` 走兜底、`/sendit/history` 正常。

## 4. 交付

- 分支 `fix/not-found` 推 `origin`,**不合并不推 main/v2-dev**;
- 汇报:分支、提交号、改动文件、门禁输出、上面 5 条实测证据;
- 开工先回「收到,开始」。
