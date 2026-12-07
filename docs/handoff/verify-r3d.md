# R3-D 徽章解锁层 · 独立验收记录(2026-12-07,新主控)

**结论:通过,已合入 `v2-dev`(合并提交 `034d676`)。**
分支 `fix/badge-overlay` @ `0843fe9`(sendit-de 自述见 `docs/handoff/v3-badge-overlay.md`)。依据 `docs/handoff/review-badge-overlay.md`。

验收人**自己重跑**,不采信实施者自述;在 `/tmp/verify-r3d`(detached `0843fe9`,node_modules 软链)独立构建,`vite preview --bypass-lock` + Chromium 375×812 实测。

## 1. 门禁(自己跑)

| 项 | 结果 |
|---|---|
| `tsc --noEmit` | exit 0 |
| `vitest run` | 16 文件 345 用例全绿 |
| `vite build` | 成功;有 chunk >500kB 警告,**基线 `0f781ea` 同样有**,非本次引入 |
| 合并后(v2-dev `51370bc` + R3-D) | tsc 0、345 全绿 |

## 2. 浏览器实测(375×812,Chromium)

| 验收点 | 实测 |
|---|---|
| 一次记录解锁 3 个徽章 | DOM 中**只有 1 层** dialog,aria「解锁 3 个徽章:V5 突破、初次登场、V3 突破」 |
| 徽章层在时撤销可点 | `elementFromPoint` 撤销按钮中心 = `<button>撤销`;**真实鼠标点击后**攀爬条数 1→0、徽章层同时消失 |
| 自动关闭 | 出现后 **2.75 s** 关闭(要求 ≤3 s) |
| 关闭按钮 | 84.6 × 47.4,可见/aria 均为「收下」(≥44) |
| 控制台 | 0 error / 0 warning |
| 徽章页 | 正常渲染;单徽章预览入口是 `import.meta.env.DEV` 专用,生产构建不存在,`state` 单徽章分支由 `unlock.test.ts` 覆盖 |

截图:`/tmp/r3d-check-overlay.png`(合并层 + 顶部撤销条)、`/tmp/r3d-check-auto.png`。脚本 `/tmp/verify-r3d.py`,未进仓库。

## 3. 代码复核要点

- `BadgeUnlock` 的自动关闭把 `onClose` 放进 `ref`,计时器只依赖 `autoHideMs` —— 这是原来「Log 每秒重渲染把计时器重置、永远不自动关」的正确修法。
- `UndoToast` 改成 portal 到 `body`、z-index 850→970。根因判断正确:`AppShell <main>` 是 z-index:1 的堆叠上下文,页面内调 z-index 压不过 body 级 portal(960)。全仓库只有 `pages/Log` 用它,无其它调用点受影响。
- 撤销时清 `badgeBatches`,撤销后不再弹这次解锁 —— 合理。
- 允许范围内改动(`features/badges/*`、`pages/Log/*`、`features/log/ui.*`、测试、`docs/handoff/v3-badge-overlay.md`),无越界。

## 4. 遗留(不阻塞合并)

1. 徽章层仍是**全屏模态**,展示期间点「记上去」不记录(模态预期,报告列「只是误导」),降级成页内浮层(方案 d)未做。
2. 徽章层打开时撤销条挪到屏幕顶部,**会盖住顶部计时器/岩馆名/结束按钮** —— 有意取舍,已在交接文档写明。
3. iOS Safari 的 `inset:0` / 动态工具栏未验,仍挂在 `docs/IPHONE-TEST.md` 真机清单里。
