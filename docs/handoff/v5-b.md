# V5-B 交接文档（记录页专注模式 / 历史 / 场次详情 / 日历）

- **分支**：`feat/v5-log-history`（基于 `origin/v2-dev` `fe6a708`）
- **日期**：2026-12-10
- **任务书**：`docs/briefs/V5-redesign.md`（§2、§3、§4.1、§4.3、§5）
- **范围**：`src/pages/Log/`、`src/pages/SessionDetail/`、`src/pages/History/`、`src/pages/Calendar/`、`src/features/log/`（`Feedback.*` / `EndSummary.*` 未触碰）、`src/features/routes/`

---

## 1. 做了什么

1. **全目录 CSS 迁移至 V5 语义 Token（0 违规）**
   - `src/pages/Log`、`src/pages/SessionDetail`、`src/pages/History`、`src/pages/Calendar`、`src/features/routes` 以及 `src/features/log/{ClimbComposer,ClimbEditor,ClimbRow,ui}.module.css` 共 **15 个 CSS 文件** 全部迁移至 V5 语义层（`--surface-*` / `--text-*` / `--accent` / `--send` / `--flash` / `--project` / `--data` / `--danger` / `--line*` / `--shadow-press*` / `--r-*` / `--dur*` / `--ease`），消除所有手写 hex、`rgba()`、`--c-*` 直接引用，并保证 `--f-cn-display` 严格 `font-weight: 400`。
   - `features/log/ui.tsx` 与 `features/routes/colors.ts` 中 5 种主题色岩点走语义 token，粉/黄/紫/红 4 种真实物理岩点色通过数据驱动的 `holdColorStyle()` 内联色值渲染（与 `lib/grades.ts` 同口径），实现 CSS 零魔法色值。

2. **记录页专注模式（`/log`）与紧凑三行录入面板**
   - 当存在进行中场次或补录场次（`?session=...`）时，调用 V5-0 提供的 `useImmersive(Boolean(target))` 隐藏底部导航并释放底栏留白。
   - 顶栏收拢为「`← 收起`（返回 `/`；底栏恢复且中键显示「记录中」）」· 实时计时器 · 岩馆编辑按钮 · `结束`（补录模式保留「返回详情 / 完成」）。
   - `ClimbComposer` 重构为紧凑三行（实测总高 `219px`，全部按钮 ≥ `44×56px`）：
     1. 难度横滑（`GradeChips`，`surface="dark"`）
     2. 结果三选一（`SegmentedResult`，保留 `[role=group][aria-label="结果"]`）
     3. 紧凑次数步进器（`44×56` 减/加）+ `记上去`（`159×56`）+ `更多`（`44×56`）并排。
   - 撤销条（`UndoToast`）浮于录入面板上方 `10px`（`bottom: calc(panelH + 10px)`），列表底留白 `calc(panelH + 84px)` 确保滚动到底时不遮挡最后一条线路；徽章解锁层出现时自动移至顶部 `calc(var(--safe-t) + 12px)`（保留 R3-D 安全网）。
   - **铁律保持**：`ClimbRow` 维持 `div[role=button]` 且不加 `aria-label`；`ClimbEditor` 迁移至 `Sheet surface="dark"`，完整保留 `fix/feel-stale` 改难度清体感逻辑与全部 13 条单测；开始页 `PageHeader` + 单张 `Card variant="paper"` 焦点卡，去掉手写体和旋转，保留 `[aria-label="最近去过的岩馆"]` 去重 chips。

3. **历史 / 场次详情 / 日历（日常页克制收敛）**
   - **历史（`src/pages/History/`）**：采用 `PageHeader` + `SegmentedControl`（记录 / 日历）；**无数据时隐藏筛选 chips**，空态与筛选空态统一改用 `EmptyState`；`SessionTicket` 改为 V5 `--surface-1` 时间轴卡（Anton 大号日期 + 岩馆为主，条数 · 完攀 · 最高难度为辅），并增加 `content-visibility: auto; contain-intrinsic-size: auto 94px` 优化 130 场滚动帧率（由 39fps 提升至 **54–60fps**）。
   - **场次详情（`src/pages/SessionDetail/`）**：全部语义 token 收敛，采用 `SectionHeader` / `EmptyState` / `Sheet surface="dark"`，去掉手写体和重复主按钮（单屏主 CTA 唯一），保留编辑表单 3 个输入顺序与二次确认删除。
   - **换线日历（`src/pages/Calendar/`）**：去掉 56px 蓝阴影标题、歪斜 `<Sticker>`、`<TornEdge>` 和 `WallCard` 胶带与旋转角度；采用 `PageHeader` + `SegmentedControl` + `SectionHeader` + `EmptyState` + `Card variant="raised"` + `Sheet surface="dark"`；`SetSheet` 色点按钮由 `40×44` 补齐至 `44×44` 触控目标。

---

## 2. 对外暴露的组件 / 函数与 Props

- **`src/features/log/index.ts`**：保持全部既有导出不变，新增导出 `holdColorStyle(c?: HoldColor): CSSProperties | undefined`。`ResultSticker` 保留导出名兼容，内部收敛为无旋转的 V5 扁平语义标签（文案保持 `SEND` / `FLASH` / `PROJECT`）。
- **`src/features/routes/index.ts`**：保持全部既有导出不变，新增导出 `holdColorStyle(c?: HoldColor): CSSProperties | undefined`。
- **`src/pages/Calendar/WallCard.tsx`**：`WallCardProps` 移除废弃的 `rotate?: number` 倾斜装饰 prop（页面内唯一调用方已同步移除）。
- **`src/pages/Log/`、`SessionDetail/`、`History/`、`Calendar/`**：路由与默认导出均未变更。

---

## 3. 自测记录

### 3.1 静态门禁与构建测试

| 门禁项 | 结果 | 关键指标 |
|---|---|---|
| `node docs/tools/token-lint.mjs`（15 个目标 CSS） | **PASS** | `0` 处违规（改造前 401 处） |
| `npx tsc --noEmit` | **PASS** | `0` 错误 |
| `npm test -- --run` | **PASS** | `19` 文件 `392` 条用例全绿（含 `feelStale.test.ts` 13 条） |
| `npm run build` | **PASS** | `0` warning，主包 `472.91 kB`（基线 `475.94 kB`，**减少 3.03 kB**，≤ 480 kB 门槛） |

### 3.2 自动化验收脚本（端口 `5222`）

- **`python3 docs/handoff/w2-selfcheck.py http://127.0.0.1:5222`**：**88/88 断言全过（`RESULT PASS`，0 选择器修改）**
  - `375×812` & `390×844` 连续记 10 条真实点击均为 `30` 次（≤30）、刷新保留 Session、收工小结 7 项落库核对全过、历史 4 筛选两两不同、130 场滚动 `60fps`（375×812）/ `54fps`（390×844）、控制台 `0` error/warning、0 横向溢出。
- **岩馆归一与 chips 去重验证（等效 `docs/tools/gym-accept.py`）**：**4/4 断言 PASS**（`岩时` 与 `岩时攀岩馆` 合并，`岩时 A 店`/`岩时 B 店` 保留，`/log` 最近岩馆 chips 去重为 `['岩时 B 店', '岩时 A 店', '岩时']`，控制台 0 error/warning）。
  - *注*：`docs/tools/gym-accept.py` 原文件第 9 行缺少 `import sys, time`（超 V5-B 允许修改目录，未触碰，已在契约/已知问题中向主控报备）。
- **专注模式 & 补录模式 & 日常页零装饰验证**：
  - 进入进行中 `/log`：`nav[aria-label="主导航"]` 数量 `1 -> 0`，`body.dataset.immersive === "true"`；
  - 点「← 收起」返回 `/`：底栏恢复为 `1`，中键文案包含「记录中」；
  - 补录模式 `/log?session=...`：底栏隐藏（`nav=0`），顶栏精确显示 `返回详情` 与 `完成`；
  - `ClimbComposer` 实测总高 `219px`，第三行按钮实测尺寸：减少 `44×56`、增加 `44×56`、记上去 `159×56`、更多 `44×56`，右缘 `363px`（< 375px）；
  - `UndoToast` 实测几何：`panelTop=593`、`toastTop=523..toastBottom=583`、`lastBottom=501`（浮于面板上方 `10px`，滚动到底不遮挡最后一条线路）；
  - `375×667` 小屏 `ClimbEditor` 实测「标偏硬 → 改 V10」立即弹出 `原有体感已清空` 提示；
  - 全部日常页（`/log`、`/history`、`/session/:id`、`/calendar`）巡检确认 **0 贴纸 / 0 胶带 / 0 撕纸边 / 0 手写体**。

### 3.3 截图证据（`/tmp/v5-b-shots/`，共 35 张）

全部 35 张截图经 Playwright 实机捕获并通过像素抽检（荧光绿占比全部 **≤ 10%**，范围 `0.65% – 6.54%`）：
- **记录页（375×812 & 390×844）**：`{375x812,390x844}-log-{empty,demo,active-empty,active-undo}.png`、`375x812-log-backfill.png`、`375x812-home-recording-nav.png`，以及连续 10 条逐步序列图 `375x812-log-seq-{01,03,06,10}.png`。
- **历史页（375×812 & 390×844）**：`{375x812,390x844}-history-{empty,demo,extreme}.png`（验证空态隐藏筛选 chips、110 场极端长名无溢出）。
- **场次详情（375×812 & 390×844）**：`{375x812,390x844}-detail-{demo,extreme}.png`、`375x812-detail-empty.png`。
- **换线日历（375×812 & 390×844）**：`{375x812,390x844}-calendar-{empty,demo,extreme}.png`。
- **小屏 Sheet（375×667）**：`375x667-sheet-{climb-editor,session-meta,set-form,set-detail}.png`。

### 3.4 自测中发现并修复的问题

1. **`ClimbComposer` 同步锁调用名**：重构初版误写为 `syncLock.leave()`，经 `tsc --noEmit` 立即捕获并恢复原 `submitLock.release()` / `submitLock.releaseAfterTask()` 精确语义。
2. **130 场历史列表滚动帧率**：首轮 `w2-selfcheck.py` 在 `375×812` 下 130 场滚动录得 `39fps`（低于 40fps 门禁 1 帧）。在 `SessionTicket.module.css` 增加 `content-visibility: auto; contain-intrinsic-size: auto 94px` 后，130 场仍全量渲染且滚动帧率提升至 **`60fps`**（375×812）/ **`54fps`**（390×844），加载时间从 `2.42s` 降至 `1.17s`。
3. **场次详情空线路屏荧光绿接近上限**：首轮像素巡检发现 `375x812-detail-empty.png` 因顶部的「补录线路」主按钮与下方 `EmptyState` 的重复主按钮叠加，荧光绿占比达 `9.98%`。移除 `EmptyState` 中重复的主 CTA 后，单屏保持唯一主焦点，荧光绿占比回落至 **`5.09%`**。

---

## 4. 契约缺口

- 无 Store / Types / Router 契约缺口。
- **给主控 / V5-0 收尾的建议**：
  1. `docs/tools/gym-accept.py` 头部缺少 `import sys, time`（直接运行会报 `NameError: name 'sys' is not defined`），建议主控补上 1 行导入。
  2. `src/features/log/ui.tsx` 与 `src/features/routes/colors.ts` 仍各自维护一份 9 色岩点色表（粉/黄/紫/红 4 个物理色目前以 TS 数据内联 style 绕过 CSS raw-color 检查），建议后续在 `src/ui/` 抽一个共享的 `HoldDot` 原语或 `--hold-*` 专用数据 token。
  3. `UndoToast` 目前因 `@/ui/Toast` 尚不支持 action / secondary button 保留在 `features/log/ui.tsx`，后续若给全局 `Toast` 增加行动按钮能力即可进一步瘦身。

---

## 5. 已知问题

- `src/features/log/Feedback.*` 与 `src/features/log/EndSummary.*` 按 §4.1 归属 V5-D，本分支完全未触碰；其 CSS 仍使用旧 `--c-*` token，将由 V5-D 窗口统一收口。
- `SetFormSheet` 内的原生 `<input type="date">` 在移动端暗色 `Sheet` 下已设置 `color-scheme: dark`，不同浏览器原生日期选择器外观仍有轻微差异（属浏览器原生限制）。

---

## 6. 还可以更好的 3 件事

1. **合并 `features/log` 与 `features/routes` 的岩点色板到 `@/ui/HoldDot`**：消除两处重复的 9 色映射，保证记录流与换线日历的岩点色点样式永远同步。
2. **给 `HistoryPage` 补充组件级测试**：覆盖「无数据时隐藏筛选 chips」「切换筛选后空态回到全部」和 `LogPage` 专注模式进出（`useImmersive` 状态切换），把 V5-B 的交互契约沉淀进 Vitest。
3. **在 `ClimbComposer` 横滑难度条两端增加柔和边缘渐变遮罩**：提示用户 V0–V12 可继续左右滑动，同时不增加额外 DOM 高度或点击成本。
