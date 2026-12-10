# V5-D 高光时刻交接文档

- **分支**：`feat/v5-moments`（基于 `origin/v2-dev` `fe6a708`）
- **日期**：2026-12-10
- **任务书**：`docs/briefs/V5-redesign.md`（§2、§2.4、§4.1、§4.3、§5）
- **负责范围**：`src/pages/Report/`、`src/features/report/`、`src/features/poster/`、`src/features/badges/BadgeUnlock.*`、`src/features/log/Feedback.*`、`src/features/log/EndSummary.*`

---

## 1. 做了什么

严格遵循 §2.4「日常页克制、高光时刻放开」原则：**完整保留并强化高光时刻的品牌表现力**（贴纸砸落、Permanent Marker 手写体、撕纸边 `TornEdge`、涂鸦圈 `Scribble`、旋转角度、大字撞色冲击力与 3 套海报模板），同时完成全量 V5 语义 token 收敛与可访问性加固：

1. **8 个 CSS Module 全部迁移至 V5 语义 token（244 处违规 → 0）**
   - `src/features/badges/BadgeUnlock.module.css`：全部 `--c-*` 与手写 `rgba()` 替换为 `--backdrop`、`--surface-paper`、`--text-on-paper-1/2`、`--line-ink`、`--line-paper-subtle`、`--accent`、`--data`、`--flash`、`--on-accent`、`--on-data`、`--on-danger`、`--surface-0`；纸白底 `.kicker` 橙字从 `--c-orange`（2.68:1）升级为 `--flash-on-paper`（5.24:1 AA 达标）；`.name` / `.itemName` 显式补 `font-weight: 400`。
   - `src/features/log/Feedback.module.css`：全部 `--c-*` 迁移至 `--send`、`--flash`、`--on-accent`、`--line-ink`、`--shadow-ink`、`--surface-paper`、`--surface-ink`、`--text-1`；`screenFlash` 改用 `color-mix(in srgb, var(--flash) 55% / 0%, transparent)` 保持同色相淡出；补齐 `@media (prefers-reduced-motion: reduce)` 关闭剧烈晃动/闪屏动画并保持静态贴纸清晰展示。
   - `src/features/log/EndSummary.tsx` & `EndSummary.module.css`：显式传 `surface="paper"` 给 `Sheet`（确保全站默认 Sheet 切换为 `dark` 时，收工小结的纸白票根高光风格不受影响），主按钮切为 V5 语义变体 `variant="primary"`；全部 `--c-*` 与虚线分隔色迁移至 `--text-on-paper-1/2`、`--flash-on-paper`、`--line-paper-subtle`、`--accent`、`--on-accent`、`--surface-white`、`--line-ink`、`--flash`。
   - `src/features/report/{MonthReport,cards,parts}.module.css` & `.tsx`：7 张撞色故事卡、空月插画舞台、攀爬柱与热力日历全部迁移至 V5 语义 token（含 TSX 内传给 `HoldIcon`/`Scribble`/SVG 的 `var(--c-*)`）；全部 `--f-cn-display`（ZCOOL 黄油体）声明显式锁定 `font-weight: 400`；`MonthReport.module.css` / `cards.module.css` 补齐 `prefers-reduced-motion: reduce`（切卡直接就位无滑动眩晕）。
   - `src/features/poster/{Poster,PosterSheet}.module.css` & `Poster.tsx` & `types.ts`：`Poster.module.css` 100% 使用直接语义 token（`--surface-0`、`--surface-paper`、`--text-1`、`--text-on-paper-1/2`、`--accent`、`--flash`、`--data`、`--line-ink`、`--project`、`--grid-line`、`--tape-paper`），**刻意避免在海报导出 DOM 中使用 `color-mix()`** 以保障 iOS Safari / 微信 WebView 下 `html-to-image` 导出 PNG 的最大兼容性；`PosterSheet.module.css` 同步补齐 `.headTitle h2` 与 `.btn` 的 `font-weight: 400`（消除 `<h2>` 浏览器合成粗体）和 `prefers-reduced-motion: reduce`；`types.ts` 的 canvas 背景色兜底 `swatch` 对齐 V5 色值 `#111111` / `#F1EFDF`。

2. **全量可靠性不变量保留**
   - `BadgeUnlock`：保留 R3-D 多徽章合并单层、默认 `autoHideMs = 2800` 且经 `closeRef` 防父组件计时重渲染重置、关闭按钮文案「收下」且实测尺寸 `88×51 px`（多徽章）/ `84×47 px`（单徽章）均 ≥ 44px。
   - `Feedback`：保留 `.slam` / `.burst` / `.miss` 类名与视口内安全字号/缩放上限，`w2-selfcheck.py` 的 `FX_SAMPLER` 在 375×812 与 390×844 下全部 3 种反馈 0 帧越界。
   - `Poster` / `SessionPosterSheet` / `html-to-image`：`exportImage.ts` 维持 `await import('html-to-image')` 动态懒加载，未膨胀主包。

---

## 2. 对外暴露的组件 / 函数与 Props

所有对外接口 100% 向后兼容，未破坏任何既有签名：

| 模块 | 导出 | 关键 Props / 签名 | 说明 |
|---|---|---|---|
| `@/pages/Report` | `default ReportPage` | 路由 `/report/:ym?` | 渲染 `<MonthReport ymParam={ym} />` |
| `@/features/report/MonthReport` | `MonthReport` | `{ ymParam?: string }` | 7 张全屏竖版故事卡 + 空月份舞台 + 海报入口 |
| `@/features/poster` | `Poster`, `PosterSheet`, `SessionPosterSheet`, `posterDataFromMonth`, `posterDataFromSession`, `renderPosterPng`, `shareOrDownload`, `downloadDataUrl`, `POSTER_TEMPLATES` | 保持原 Props | 3 套 1080×1920 模板 + 动态懒加载 `html-to-image` 导出 |
| `@/features/badges/BadgeUnlock` | `default BadgeUnlock` | `{ state?, states?, onClose?, autoHideMs = 2800 }` | 单/多徽章合并一层砸落动效 |
| `@/features/log/Feedback` | `default Feedback` | `{ fx: FeedbackState \| null, onDone: () => void }` | 完攀/FLASH/未完成 900ms 非阻塞反馈 |
| `@/features/log/EndSummary` | `default EndSummary` | `{ open, session, stats, badges, now, onClose, onViewDetail, onHome }` | 纸白票根风收工小结弹层（显式 `surface="paper"`） |

---

## 3. 自测记录

### 3.1 静态与构建门禁

| 门禁 | 命令 | 结果 |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **0 错误** |
| 单元测试 | `npm test` | **19 个文件 / 392 条全部通过** |
| 生产构建 | `npm run build` | **0 warning**；主包 `index-BH7710zq.js` = **475.96 kB**（基线 `475.94 kB`，+0.02 kB，≤ 480 kB 门槛）；`html-to-image` 保持独立懒加载 chunk `es-DHfo6igX.js`（12.49 kB） |
| Token Lint | `node docs/tools/token-lint.mjs src/pages/Report src/features/report src/features/poster src/features/badges/BadgeUnlock.module.css src/features/log/Feedback.module.css src/features/log/EndSummary.module.css` | **PASS：扫描 8 个 CSS 文件，0 处违规**（改前 244 处） |

### 3.2 `w2-selfcheck.py` 回归实测（端口 5224，preview 构建产物）

- `python3 docs/handoff/w2-selfcheck.py http://127.0.0.1:5224`：**RESULT PASS（88/88 全过）**
  - `375×812`：`完攀`（49 帧, bad=0）、`FLASH`（53 帧, bad=0）、`未完成`（55 帧, bad=0）；徽章解锁层自动出现（900ms）并在 2600ms 自动关闭；收工小结 10 项断言全过；控制台 `[]`。
  - `390×844`：`完攀`（15 帧, bad=0）、`FLASH`（30 帧, bad=0）、`未完成`（17 帧, bad=0）；徽章解锁层自动关闭（2100ms）；收工小结 10 项断言全过；控制台 `[]`。

### 3.3 Playwright 改前/改后对比截图与实测（存 `/tmp/v5-d-shots/{before,after}/`）

在 `375×812`、`390×844`、`375×667`（Sheet 矮屏）及 `prefers-reduced-motion: reduce` 下分别截取改前 38 张 + 改后 39 张（含单徽章解锁与 1080×1920 实导 PNG）：

- **月报故事卡**：演示数据（第 1–7 张全套）、空月份（`2020-01`）、极端数据（单月 120 条含 V12）——`before` vs `after` 像素 RMS 差异仅 `0.60–1.64 / 255`，撞色块、手写涂鸦、岩点拼贴与冲击力完全保持；
- **海报弹层**：3 套模板（街头贴纸 / 复古目录 / 战绩票根）× `375×812` / `390×844` + `375×667`——`PosterSheet` 标题 `h2` 实测 `fontWeight === "400"`（消除合成粗体）；实测点击「保存图片」导出 `sendit-2026-12-ticket.png`，尺寸实测 **1080×1920**（149,414 bytes）；
- **结束小结**：`375×812` / `390×844` / `375×667`——`before` vs `after` RMS 差异 `0.28–0.96 / 255`，纸白票根与荧光绿高亮语录完整保留；
- **完攀 / FLASH / 未完成反馈**：`FX_SAMPLER` 全部 `bad = 0`；`reduced-motion` 下静态贴纸完整可见（RMS 差异 `0.87 / 255`）；
- **徽章解锁层**：单徽章（`badge-unlock-single-375x812.png`，按钮「收下」`84×47px`）与多徽章合并一层（`badge-unlock-multi-375x812.png`，按钮「收下」`88×51px`，实测自动关闭）；`reduced-motion` 下无动画且卡片与文案完整可见；
- **全量检查**：0 console error、0 console warning、0 横向溢出（全部截图 `scrollWidth === innerWidth`）。

### 3.4 自测中发现并修复的问题

1. **ZCOOL 浏览器合成粗体**：排查发现 `PosterSheet.module.css` 的 `.headTitle h2` 与 `MonthReport.module.css` 的 `.emptyTitle`（`<h1>`）使用了 `--f-cn-display` 但未显式写 `font-weight: 400`，在 UA 默认样式下被合成粗体；已全部显式补齐 `font-weight: 400` 并在浏览器 computed style 验证通过。
2. **`BadgeUnlock` 纸白卡橙字对比度偏低**：原 `.kicker` 在 `--c-paper` 上使用 `--c-orange`（2.68:1），迁移至 V5 语义 token 时改用 `--flash-on-paper`（5.24:1），符合 WCAG AA。
3. **`Feedback` 与 `MonthReport` 缺少 `prefers-reduced-motion: reduce` 兜底**：补齐 reduced-motion 媒体查询，关闭闪屏/抖动与滑轨位移动画，同时保留完整信息与贴纸构图。
4. **`EndSummary` 显式声明 `surface="paper"`**：防止后续全站把 `Sheet` 默认值从 `'paper'` 切为 `'dark'` 后导致收工小结出现黑底压黑字。

---

## 4. 契约缺口

无数据模型、Store、路由或组件库契约缺口。现有 V5-0 语义 token 完整覆盖了高光时刻所需的表面、文字、语义强调、纸白辅助线与贴纸装饰色；仅有少量月报热力日历 1 级浅色块与描边水印使用了 `color-mix(in srgb, var(--semantic) N%, transparent)`（均位于页面运行态，不涉及 `html-to-image` 海报导出链路）。

---

## 5. 已知问题

- `src/features/report/parts.module.css`（热力日历 1 级格子）、`cards.module.css`（背景描边大字/虚线框）、`MonthReport.module.css`（未读进度段）和 `Feedback.module.css`（FLASH 闪屏关键帧）使用了标准 CSS `color-mix(in srgb, var(--token) N%, transparent)`。Chrome 111+ / Safari 16.2+ / Firefox 113+ 原生支持；极老旧浏览器（iOS < 16.2）下这些半透明装饰项会回退为透明，但不影响核心数据可读性，且海报导出 DOM（`Poster.module.css`）已完全规避 `color-mix()`。
- `src/features/poster/exportImage.ts` 默认参数 `backgroundColor = '#0B0B0B'` 仅作兜底（调用方 `PosterSheet` 始终传 `meta.swatch`，已对齐 `#111111` / `#F1EFDF` / `#FF5A1F`）。

---

## 6. 还可以更好的 3 件事

1. **在 `tokens.css` 补充少量高光半透明语义 token**：如若后续需要兼容 iOS < 16.2，可把热力日历 1 级色（`--heat-send-1` / `--heat-flash-1` / `--heat-data-1`）与暗底浅分割线收口进 `tokens.css`，彻底替代 `color-mix()`。
2. **为 `BadgeUnlock` 与 `Feedback` 补充组件单测**：覆盖多徽章合并、父组件高频重渲染下 `autoHideMs` 不被重置、以及 `Feedback` 900ms 自动回调 `onDone`，把 R3-D 契约也沉淀到 `vitest`。
3. **海报导出支持微信内长按保存提示优化**：移动端微信内置浏览器不支持 `<a download>`，可在导出成功后于预览弹层直接提供 `<img>` 长按保存态，进一步提升分享转化。
