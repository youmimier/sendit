# V5-A 交接文档（首页 / 我的 / 设置 / 404）

- **分支**：`feat/v5-home-me`（基于 `origin/v2-dev` `fe6a708`）
- **Worktree**：`/home/h-youmimier/code/sendit-v5-a`
- **日期**：2026-12-10
- **任务书**：`docs/briefs/V5-redesign.md`（§2、§3、§4.1、§4.3、§5）

---

## 1. 做了什么

将 `Home`、`Me`、`Settings`（含 `BackupResultSheet`）、`NotFound` 四个页面目录完整迁移至 V5 设计语言与语义 token，全部复用 V5-0 基础组件（`PageHeader`、`SectionHeader`、`Card`、`ListRow`、`StatTile`、`EmptyState`、`Button`、`Sheet`），严格遵守 §2.4「日常页克制」规则（零 `Sticker` / `Tape` / `TornEdge` / `Scribble` / 手写体、每屏 ≤ 1 张纸白焦点卡）。

1. **首页（`src/pages/Home/`）**
   - 顶栏改为 `PageHeader`：小号 kicker「`SEND IT.`」+ 时段问候标题（ZCOOL 400）+ 副标题「记录每一次尝试和突破」。全页「`SEND IT.`」仅出现 **1 次**，**去掉右上角设置齿轮与底部旧设置链接**（设置唯一入口收口至「我的」）。
   - 三块信息架构一眼分明，在 375×812 首屏全部可见（底栏之上 605–608px 内收束）：
     - **① 今天**：`Button variant="primary" size="lg" full`；空闲时为「开始攀岩」，进行中自动变为「`继续记录 · 已记 N 条`」并带状态点。
     - **② 本月**：本页唯一焦点卡 `Card variant="paper"`，放 `StatTile`（次数 / 完攀 / 最高难度）+ 顶部「月报 →」+ 底部汇总（完攀率 · FLASH · 尝试）；空态改用 `EmptyState` 并保留「先看看演示数据」文字链与确认弹窗。
     - **③ 上次**：`Card variant="raised"`，展示日期 · 岩馆 · 条数 / 完攀 / FLASH，整卡可点击进入详情；空态同样呈现「上次」区块，确保空/演示两态一眼可见三块结构。
   - 完整保留真实数据 ≥ 20 条且到期时的备份提醒（`shouldRemindBackup`），演示数据下不弹；采用 `Card variant="raised"` 以确保焦点卡 ≤ 1。

2. **我的（`src/pages/Me/`）**
   - `PageHeader`（`PROFILE` / `我的` / `本机数据 · 未开启云同步`）。
   - 顶部唯一焦点卡 `Card variant="paper"`：三格 `StatTile`（总次数 / 最高完攀 / 徽章 `x/14`）+ 分隔线下一行备份状态（`describeBackupStatus`）。
   - 「记录」分组（`ListRow`）：徽章、视频相册、分析报告。
   - 「数据」分组（`ListRow`）：备份与恢复（`/settings#backup`）、**设置（唯一入口，`/settings`）**。
   - 原 4 条占位合并为**单行**不可点击 `ListRow`：「`搭子 · 社区 · 岩馆 · 云同步`」+ 右侧「`即将上线`」（375px 实测零截断）。

3. **设置（`src/pages/Settings/`）**
   - 彻底移除旧版橙色倾斜印章（`.stamp`）、`Sticker`、`TornEdge`、`Permanent Marker` 手写体（`.handNote`）与硬偏移装饰。
   - 收敛为清晰的**「数据」**与**「关于」**两块：
     - 「数据」：使用 `ListRow` 承载导出 JSON、导入 JSON、载入演示数据、清空所有数据（`--danger` 警示色），并保留 `#backup` 锚点定位的平台备份去向说明卡（`Card variant="raised"`）。
     - 「关于」：`Card variant="raised"` 展示版本 / 存储 / 账号 / 网络信息 + 「回到首页」次级按钮。
   - 保留导出结果抽屉、导入差异确认弹窗、导入后 10 秒可撤销条（`role="status" aria-live="polite"`）与全部无障碍属性。
   - **`BackupResultSheet`**：切换至 `Sheet surface="dark"`（`--surface-2`，20px 顶圆角），操作按钮统一放在 `Sheet` 的 `footer` 槽位，375×667 小屏下不溢出且底部双按钮始终可点。

4. **404 与错误兜底（`src/pages/NotFound/`）**
   - 去掉 `NotFoundPage` 与 `RouteErrorPage` 中的 `Sticker` 与旧色板阴影，全部迁移至语义 token + `Card variant="raised"` + V5 `Button`（`primary` / `secondary`）。
   - 完整保留 `NotFound.test.ts` 断言的所有中文文案与路径展示（「墙上没这条线」、「回首页」、「去记录」、原样显示 `pathname`），超长路径支持 `overflow-wrap: anywhere` 不横向溢出。

---

## 2. 对外暴露的组件 / 函数与 Props

均保持既有导出签名与路由契约不变，无破坏性变更：

- `src/pages/Home/index.tsx`：`export default function HomePage()`
- `src/pages/Me/index.tsx`：`export default function MePage()`
- `src/pages/Settings/index.tsx`：`export default function SettingsPage()`
- `src/pages/Settings/BackupResultSheet.tsx`：`export default function BackupResultSheet(props: BackupResultSheetProps)`（Props：`open`, `ok`, `json`, `onClose`, `onRetry`）
- `src/pages/NotFound/index.tsx`：`export default function NotFoundPage()`、`export function RouteErrorPage()`

---

## 3. 门禁与自测记录

### 3.1 静态门禁与构建

- **Token Lint**：
  ```text
  $ node docs/tools/token-lint.mjs src/pages/Home src/pages/Me src/pages/Settings src/pages/NotFound
  token-lint PASS: 扫描 5 个 CSS 文件，0 处违规。
  ```
  （改造前为 132 处违规 → 改造后 **0 处违规**，退出码 0。）
- **TypeScript**：`npx tsc --noEmit` — **0 错误**。
- **单元测试**：`npm test` — **19 个测试文件、392 条用例全部通过**（含 `src/pages/NotFound/NotFound.test.ts` 3/3）。
- **生产构建**：`npm run build` — **0 warning**，主包 `dist/assets/index-DuGcKe1-.js` 为 **`473.66 kB`**（gzip `153.32 kB`），较 V5-0 基线 `475.94 kB` 净降 `-2.28 kB`（远低于 ≤ 480 kB 门槛）。

### 3.2 Playwright 实测与截图清单（端口 `5221`，目录 `/tmp/v5-a-shots/`）

通过 `npx vite preview --port 5221 --host 127.0.0.1 --strictPort --bypass-lock` 实测并截取 **25 张**截图（测完已 `kill` 服务进程，端口释放）：

- **首页（Home）**：
  - `/tmp/v5-a-shots/home-demo-375x812.png`、`/tmp/v5-a-shots/home-demo-390x844.png`
  - `/tmp/v5-a-shots/home-empty-375x812.png`、`/tmp/v5-a-shots/home-empty-390x844.png`
  - `/tmp/v5-a-shots/home-extreme-375x812.png`、`/tmp/v5-a-shots/home-extreme-390x844.png`（12 场 / 108 条 / 最高 V12 / 超长岩馆名 + 真实数据触发备份提醒）
  - `/tmp/v5-a-shots/home-active-375x812.png`（进行中：`继续记录 · 已记 3 条`）
  - `/tmp/v5-a-shots/home-single-375x812.png`（1 场 1 条边界态）
- **我的（Me）**：
  - `/tmp/v5-a-shots/me-demo-375x812.png`、`/tmp/v5-a-shots/me-demo-390x844.png`
  - `/tmp/v5-a-shots/me-empty-375x812.png`、`/tmp/v5-a-shots/me-empty-390x844.png`
  - `/tmp/v5-a-shots/me-extreme-375x812.png`、`/tmp/v5-a-shots/me-extreme-390x844.png`
- **设置（Settings）**：
  - `/tmp/v5-a-shots/settings-demo-375x812.png`、`/tmp/v5-a-shots/settings-demo-390x844.png`
  - `/tmp/v5-a-shots/settings-empty-375x812.png`、`/tmp/v5-a-shots/settings-empty-390x844.png`
  - `/tmp/v5-a-shots/settings-extreme-375x812.png`、`/tmp/v5-a-shots/settings-extreme-390x844.png`
  - `/tmp/v5-a-shots/settings-backup-sheet-375x667.png`（`BackupResultSheet` `surface="dark"` 小屏验证）
  - `/tmp/v5-a-shots/settings-undo-375x812.png`（覆盖导入后 10 秒撤销条）
- **404（NotFound）**：
  - `/tmp/v5-a-shots/notfound-demo-375x812.png`、`/tmp/v5-a-shots/notfound-demo-390x844.png`
  - `/tmp/v5-a-shots/notfound-extreme-375x812.png`（超长错误路径折行验证）

### 3.3 实测指标与交互验证结果

- **Console**：全部 25 个页面/状态与交互流均为 **0 error / 0 warning / 0 pageerror**。
- **横向溢出**：全视口（375×812、390×844、375×667）**0 px 溢出**。
- **触控目标**：全页所有可见 `a` / `button` / `[role="button"]` 均 **≥ 44×44px**（0 例不达标）。
- **荧光绿占比（首屏像素测算）**：Home demo `7.05%`、Home empty `7.05%`（均 ≤ 10%）；Me `1.52%`、Settings `1.52%`（内容区 0%，仅底栏中央 `+` 按钮）。
- **装饰与字体审计**：4 页均为 `stickers = 0`、`handFonts = []`、`zcoolBold = []`、`paperCards ≤ 1`。
- **首页专项核验**：
  - 「`SEND IT.`」全文精确出现 **1 次**；`a[href="/settings"]` 与 `a[aria-label="设置"]` 均为 **0**。
  - 首屏 3 块高度（375×812）：演示态 `今天(140–231)` / `本月(255–433)` / `上次(457–608)`；空态 `今天(140–231)` / `本月(255–490)` / `上次(514–605)`，均完整落于底栏之上。
  - 备份提醒在演示数据下为 `0`（不弹），在真实数据 ≥ 20 条下为 `1`（正常弹出）。
- **核心交互流核验**：
  - 「我的 → 设置」可直达 `/settings`；「我的」单行即将上线标题 `搭子 · 社区 · 岩馆 · 云同步` 实测 `249px / 249px` 零截断。
  - 设置「导出 JSON」弹出 `BackupResultSheet`（`data-surface="dark"`），375×667 下三按钮（`关闭` 44×44、`复制 JSON` 167×44、`再试一次` 167×44）全部在视口内（`bottom: 651 ≤ 667`）。
  - 设置「导入 JSON → 覆盖导入 → 撤销」实测场次数 `27 → 1 → 27` 完整恢复；`/settings#backup` 正常定位至备份说明卡。
  - 404 点击「回首页」跳 `/`、点击「去记录」跳 `/log`。

### 3.4 自测中发现并解决的细节

1. `ListRow` 在 `v5.css` 中默认对 `.si-row-sub` 设置了 `white-space: nowrap; text-overflow: ellipsis`，在设置页会截断较长的备份状态和导入说明；通过 `Settings.module.css` 局部放开 `.rowWrap :global(.si-row-sub) { white-space: normal; }`，确保关键提示（如「不含视频文件」、备份新增条数）完整显示且不改 `src/ui/`。
2. 首页「上次」卡片在空态下若直接隐藏会导致空态首屏看不出「今天 / 本月 / 上次」三块结构，因此在空态保留了精简的「上次」普通卡提示，使演示态与空态结构保持一致。

---

## 4. 契约缺口

- 无数据模型、Store 或路由契约缺口。
- **给 V5-0 的轻量组件建议（非阻塞）**：`ListRow` 未来可考虑增加 `wrapSubtitle?: boolean` 属性，避免长说明页需要通过 `:global(.si-row-sub)` 覆盖单行省略。

---

## 5. 已知问题

- `ConfirmDialog` 当前仍由 `src/ui/v5.css` 保持纸白样式（由 V5-0 统一维护），本任务未触碰 `src/ui/`，因此设置页与首页的导入/演示/清空确认弹窗与全站保持一致的纸白弹层样式。
- `vitest` 运行 `NotFound.test.ts`（`renderToString` + `MemoryRouter`）时，React Router 仍会打印 `useLayoutEffect` SSR 提示（既有基线行为，3/3 用例均通过）。

---

## 6. 还可以更好的 3 件事

1. **备份状态跨页实时同步**：目前首页与「我的」在挂载时读取 `readBackupMeta()`，若未来支持多标签页并发打开，可监听 `storage` 事件同步更新备份状态文本。
2. **首页问候语与攀岩状态联动**：目前按本地时间段显示早安 / 下午好 / 晚上好，后续可结合连续周数或当月目标给一句更贴近攀岩语境的轻量动态副标题（≤ 16 字）。
3. **为 V5-A 增加轻量渲染单测**：在后续回归测试中可补齐 `Home`（`SEND IT.` 次数、无齿轮、进行中文案）与 `Me`（设置唯一入口、即将上线单行）的组件单测，防止后续迭代误回退。
