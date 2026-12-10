# CONTRACTS — 所有窗口共同遵守(Phase 0 由主控落地为代码)

> 改动本文件中的任何契约 = 必须先告知主控。需要新字段/新函数,在自己目录内扩展,或在交接说明里提需求,**不要直接改别人的文件**。

## 1. 技术栈
- Vite + React 18 + TypeScript(strict)+ react-router-dom v6
- 状态:Zustand + `persist` 中间件,key `sendit.v1`
- 样式:全局 `src/styles/tokens.css`(CSS 变量)+ 每个组件同名 `.module.css`。**不引入 Tailwind / UI 库**
- 图表:手写 SVG 组件,不引入图表库
- 海报:`html-to-image`
- 日期:原生 `Date` + `src/lib/date.ts` 小工具,不引入 dayjs
- 包管理:npm。**新增依赖前先告知主控**(避免 lockfile 冲突)。worktree 里用符号链接共用主仓库 `node_modules`,见 README
- 运行环境:Node 22 LTS、TypeScript 7(无 `baseUrl`);路径别名 `@/` → `src/`
- 字体已本地化:Anton / Bebas Neue / ZCOOL QingKe HuangYou / Permanent Marker / Space Mono / Noto Sans SC(400+700),由 `styles/fonts.css` 声明(unicode-range 分片,按需加载)。海报导出前务必 `await document.fonts.load(...)` 对应字体

## 2. 目录与所有权
```
src/
  main.tsx, App.tsx, routes.tsx        主控(Phase 0 后冻结)
  types.ts                             主控(冻结)
  store/index.ts                       主控(冻结;只用不改)
  lib/date.ts, lib/grades.ts           主控(冻结)
  lib/seed.ts                          主控(演示数据生成)
  lib/stats.ts                         W3(Phase 0 有桩,W3 实现)
  lib/achievements.ts                  W3
  styles/tokens.css, base.css          主控(Phase 0 定稿)→ W1 可扩展 base.css
  ui/        设计系统原语              W1
  layout/    AppShell、BottomNav       W1
  pages/Home/, pages/Settings/         W1
  pages/Log/, pages/History/, pages/SessionDetail/   W2
  features/log/                        W2
  pages/Stats/, pages/Badges/          W3
  features/charts/, features/badges/   W3
  pages/Report/                        W4
  features/report/, features/poster/   W4
public/fonts, public/icons             W1
```
**规则**:只在自己的目录里新增/修改文件。需要共享组件 → 去 `ui/` 里找;没有就在自己目录里先做一个私有版,交接说明里写"建议上收到 ui/",由 W1/主控合并时处理。

## 3. 数据模型(`src/types.ts`)
```ts
export type Grade = number;            // 0..12 对应 V0..V12;展示用 gradeLabel(g) => 'V3'
export type ClimbResult = 'flash' | 'send' | 'project';

export interface Climb {
  id: string;
  sessionId: string;
  grade: Grade;
  attempts: number;        // ≥1
  result: ClimbResult;
  name?: string;           // 线路名/编号,可选
  holdColor?: HoldColor;   // 岩点颜色,可选
  note?: string;
  createdAt: number;       // ms 时间戳,用于排序
}
export type HoldColor = 'green'|'orange'|'blue'|'black'|'white'|'pink'|'yellow'|'purple'|'red';

export interface Session {
  id: string;
  date: string;            // 'YYYY-MM-DD' 本地日期
  startedAt: number;
  endedAt?: number;        // 未设置 = 进行中
  gym?: string;
  note?: string;
  climbs: Climb[];         // 内嵌,按 createdAt 升序
}
```
**不变量**(store 内强制,UI 也要遵守):
- `result==='flash'` ⇒ `attempts===1`
- `result==='send'` ⇒ `attempts>=2`(若用户填 1 次完攀,就是 flash)
- `result==='project'` 可为任意 attempts ≥1
- 同一时刻最多 1 个进行中 Session(`endedAt` 为空)

## 4. Store API(`src/store/index.ts`,`useStore`)
```ts
sessions: Session[]                       // 按 startedAt 降序
activeSessionId: string | null
startSession(init?: {date?: string; gym?: string}): string   // 返回 id;已有进行中则返回它
endSession(id: string): void
addClimb(sessionId: string, c: Omit<Climb,'id'|'sessionId'|'createdAt'>): Climb
updateClimb(sessionId: string, climbId: string, patch: Partial<Climb>): void
removeClimb(sessionId: string, climbId: string): void
updateSession(id: string, patch: Partial<Omit<Session,'id'|'climbs'>>): void
removeSession(id: string): void
createPastSession(date: string, gym?: string): string        // 补录:已结束的 Session
lastGrade: Grade                           // 记录流默认难度(最近一次添加的)
exportJSON(): string
importJSON(json: string): {ok: boolean; error?: string}
loadDemo(): void                           // 载入 seed 数据(覆盖前需 UI 确认)
clearAll(): void
```
读取数据用选择器:`useStore(s => s.sessions)`。**统计一律走 `lib/stats.ts` 纯函数,不在组件里手算。**

## 5. 统计 API(`src/lib/stats.ts`,W3 实现,纯函数、可单测)
```ts
export interface Totals { sessions:number; climbs:number; sends:number; flashes:number;
  attempts:number; sendRate:number; flashRate:number; hardestSend: Grade|null; hardestFlash: Grade|null; }
totals(sessions: Session[]): Totals
gradeDistribution(sessions: Session[]): {grade:Grade; total:number; sends:number; flashes:number}[]  // 补齐 0..maxGrade
monthlyBuckets(sessions: Session[], months?: number): MonthBucket[]   // 近 N 月,含空月
monthStats(sessions: Session[], ym: string /*'2025-03'*/): MonthStats  // 战报用:Totals + 最佳单日 + 与上月对比 + 最难线 + 活跃天数
progressSeries(sessions: Session[]): {ym:string; hardestSend:Grade|null; sendRate:number}[]
heatmap(sessions: Session[], days?: number): {date:string; count:number}[]
streaks(sessions: Session[]): {currentWeeks:number; bestWeeks:number}
```
`sendRate`/`flashRate` 为 0–1 小数,分母为 0 时返回 0。展示层负责转百分比。

## 6. 成就 API(`src/lib/achievements.ts`,W3)
```ts
export interface BadgeDef { id:string; name:string; en:string; desc:string; icon:string /*组件内 SVG key*/;
  tier:'common'|'rare'|'epic'; target:number; progress:(s:Session[])=>number; }
evaluate(sessions): {def:BadgeDef; progress:number; unlocked:boolean}[]
```
`unlocked = progress >= target`。W3 实现解锁时间(可由数据推算 `unlockedOn?: string`)。

## 7. 设计 Token(`src/styles/tokens.css`)

> **V5 冻结约束**：原有 `--c-*` 原始色板仅作为底座与未迁移旧页兼容保留；**V5 起页面和组件的 CSS 只许引用语义层**，由 `node docs/tools/token-lint.mjs <目录>` 校验（零 hex/`rgba()`、零直接引用 `--c-*`、ZCOOL 只能 `font-weight: 400`）。

```css
:root {
  /* 表面层级（只允许这三种卡片/弹层层级） */
  --surface-0: var(--c-black);        /* #111111 页面底 */
  --surface-1: var(--c-graphite);     /* #1D1D1B 普通卡片、列表行（1px --line，圆角 12，无阴影） */
  --surface-2: #262624;               /* Sheet、弹层、按下态（顶部圆角 20） */
  --surface-sunken: #0b0b0b;          /* 输入槽、分段控件底 */
  --surface-paper: var(--c-paper);    /* #F1EFDF 每屏最多 1 张焦点卡（3px 黑边 + --shadow-press） */

  /* 文字色 */
  --text-1: var(--c-paper);                /* 深底主文字 */
  --text-2: var(--c-mute-on-dark);         /* #9A968B 深底次级文字（≥4.88:1） */
  --text-on-paper-1: var(--c-black);       /* 纸白底主文字 */
  --text-on-paper-2: var(--c-mute-on-light); /* #5E5C57 纸白底次级文字（5.76:1） */

  /* 强调与语义色 */
  --accent: var(--c-neon);            /* #B5F51A 主按钮、底栏激活（每屏面积 ≤10%） */
  --on-accent: var(--c-black);
  --send: var(--c-neon);              /* 完攀语义 */
  --flash: var(--c-orange);           /* #FF5A1F FLASH、进行中 */
  --flash-on-paper: var(--c-orange-dark); /* #B03A00 浅底上的橙字（≥5.24:1） */
  --project: var(--c-grey);           /* #8A867B 未完成语义 */
  --data: var(--c-blue-bright);                    /* 图表数据、冷对比；深底 ≥3:1，纸白大数字 4.35:1 */
  --on-data: var(--c-white);
  --danger: var(--c-orange);          /* 危险操作（深底） */
  --on-danger: var(--c-black);

  /* 描边、阴影、圆角、动效 */
  --line: #2e2e2b;
  --line-strong: #4a4843;
  --line-ink: var(--c-black);
  --shadow-press: 4px 4px 0 #000000;  /* 只给主按钮和焦点卡 */
  --r-card: 12px; --r-sheet: 20px; --r-pill: 999px;
  --dur-fast: 150ms; --dur: 240ms; --ease: cubic-bezier(0.2, 0.8, 0.2, 1);

  /* 字号、间距、字体、布局（沿用 V4 阶梯，不再新增档位） */
  --fs-page: 34px; --fs-section: 20px; --fs-num: 40px; --fs-body: 15px; --fs-meta: 12px; --fs-label: 11px;
  --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 24px; --sp-6: 32px;
  --f-display: 'Anton', 'ZCOOL QingKe HuangYou', sans-serif;
  --f-cn-display: 'ZCOOL QingKe HuangYou', 'Anton', sans-serif; /* 只能 font-weight: 400 */
  --f-hand: 'Permanent Marker', cursive;                        /* 只用在高光时刻 */
  --f-mono: 'Space Mono', monospace;
  --f-body: 'Noto Sans SC', system-ui, -apple-system, sans-serif;
  --nav-h: 72px; --safe-b: env(safe-area-inset-bottom, 0px); --safe-t: env(safe-area-inset-top, 0px); --page-pad: 16px;
}
```
难度配色函数：`gradeColor(g)` 在 `lib/grades.ts`（0–2 neon / 3–4 blue / 5–6 orange / 7+ black + neon 字）。
视觉收敛规则：暗色底 `--surface-0` 为主，每屏最多 1 张 `--surface-paper` 焦点卡；日常页克制（不用 Sticker/Tape/TornEdge/Scribble/手写体），高光时刻（完攀反馈、徽章解锁、收工小结、月报、海报）全部放开。

## 8. 代码约定
- 函数组件 + hooks;文件 PascalCase;每组件一个同名 `.module.css`
- 不在 JSX 里写魔法色值,一律 `var(--c-*)`
- 所有可点击元素 `min-height:44px`;状态要有 `:active` 反馈(阴影收缩 + translate)
- 无障碍:图标按钮要 `aria-label`;动效读 `prefers-reduced-motion`
- 中文文案集中在组件内即可(MVP 不做 i18n),但避免散落在逻辑里
- commit 小步提交,信息格式 `w2: 记录流难度选择器`

## 9. 协作协议
1. 每个窗口用独立 worktree:`git worktree add ../sendit-w2 -b feat/w2-log main`
2. 完成后:`npx tsc --noEmit && npm run build` 通过 → 提交 → 在 `docs/handoff/wN.md` 写交接(做了什么 / 对外暴露了什么 / 需要主控处理什么 / 已知问题)→ 通知主控合并
3. 遇到契约缺口(缺字段、缺函数)→ **不要自己改契约**,写进交接文档"需求"一栏,先在本目录内绕过
4. 开发期数据:进 `/settings` 点「载入演示数据」,或控制台 `useStore.getState().loadDemo()`


## 10. V2 增补契约(主控冻结,`adcf24f` 之后)

> 只增不改:第 3、4 节的原有字段与函数**不变**。老数据没有下面的任何字段/集合,必须照常工作。

### 10.1 类型(`src/types.ts`)
- `Climb.routeId?: string` —— 指向 `Route.id`。
- `RouteSet { id, gym, wall?, setDate, teardownDate?, note? }` —— 一批换线;`teardownDate` 为空 = 还在墙上。
- `Route { id, routeSetId, label, grade, holdColor? }` —— 属于某个 `RouteSet`。
- `VideoClip { id, sessionId, climbId?, createdAt, sizeBytes, mime, durationSec?, thumbDataUrl? }` —— **仅元数据**。
- **视频 ↔ 线路的关系只存在 `VideoClip.climbId`**,`Climb` 上不存 `videoIds`(避免两头不一致)。

### 10.2 Store(`useStore`)
```ts
routeSets: RouteSet[]   // 按 setDate 降序
routes: Route[]
videos: VideoClip[]     // 按 createdAt 降序

addRouteSet(init) / updateRouteSet(id, patch) / removeRouteSet(id)   // 删批次 → 级联删 Route,并清 Climb.routeId
addRoute(init) / updateRoute(id, patch) / removeRoute(id)            // 删线路 → 清 Climb.routeId
addVideo(v) / updateVideo(id, patch) / removeVideo(id)               // addVideo 同 id 覆盖;不删文件
newVideoId(): string                                                 // 先取 id → 写 IndexedDB → 再 addVideo
```
**级联规则(store 内强制,UI 不用管):**
| 操作 | 结果 |
|---|---|
| `removeSession` | 该次攀岩的 `videos` 元数据一并删除 |
| `removeClimb` | 视频**保留**,只清掉 `climbId` |
| `removeRouteSet` / `removeRoute` | 清掉 `Climb.routeId`,攀岩记录本身保留 |
| `loadDemo` / `clearAll` | 清空 `routeSets` / `routes` / `videos` |

### 10.3 导入导出(`exportJSON` / `importJSON`)
- 导出 `version: 2`,新增 `routeSets`、`routes`、`videos`。**`videos` 只有元数据,不含视频文件。**
- 导入 v1 老文件(无这些字段)→ 换线与线路视为空,正常成功。
- 导入时丢弃悬空数据:`routeId` 指向不存在的线路则清掉;`routeSetId` 对不上的线路丢弃。
- **导入不会从文件恢复 `videos`。** 只保留「本机已有、且所属攀岩在导入后仍存在」的视频元数据。结论:
  - 同一台手机恢复备份 → 视频还能回看;
  - 换手机 → 视频回不来。**设置页与导出提示必须明说「备份不含视频文件」。**

### 10.4 窗口边界
| 归属 | 内容 |
|---|---|
| 主控 | `types.ts`、`store/index.ts`、`routes.tsx`、底部导航、导入导出 |
| 视频窗口 | `lib/videoStore.ts`(IndexedDB 读写、孤儿清理、空间占用)、`features/video/`、视频相关页面 |
| 评分窗口 | `lib/score.ts`、`lib/insights.ts`、`pages/Insights/` |
| 换线日历 | `pages/Calendar/`、`features/routes/`(只调用上面的 store 方法,不改 store) |
- 需要新字段/新方法 → 写进交接文档提需求,不要自己改 `types.ts` / `store`。

### 10.5 存储修订(主控,覆盖 10.2 / 10.3 中相关描述)
实测发现:200 条视频元数据(含封面)使 `localStorage['sendit.v1']` 达到约 1.17M 字符,localStorage 写满时战绩会静默写失败。因此:
- **`videos` 元数据不再进 localStorage**,改存 IndexedDB 库 `sendit-video-meta`(`lib/videoMeta.ts`)。`sendit.v1` 只含 sessions / routeSets / routes 等,加 200 条视频后仍约 48K 字符。
- store 新增 `videosReady: boolean`:启动时异步读回元数据,读回前为 `false`。**相册页读回前必须显示加载中,不能当成「没有视频」**。浏览器不支持 IndexedDB 时 `videosReady` 初始即为 `true`,`videos` 只在内存。
- 旧的 v2-dev 构建遗留在 localStorage 里的 `videos` 会在读回时与 IndexedDB 按 id 取并集,不丢。
- 导出备份的 `videos` **去掉 `thumbDataUrl`**(200 条约 1MB),其余元数据保留;导入仍不从文件恢复视频(见 10.3)。
- **存储写失败不再静默**:`localStorage` 写失败(含 `QuotaExceededError`)和视频元数据写失败,都会派发 `sendit:storage-error` 事件(`reportStorageError`),`layout/StorageWatcher` 弹出提示,本地写失败时引导去设置导出备份。内存里的数据不丢。
- 设置页文案已写明「备份不含视频文件」。

**10.5 补充**:store 另有 `videosLoad: 'pending' | 'ok' | 'failed'`。`videosReady=true` 只代表「读回流程结束」,**不代表 `videos` 为空是可信的**:读回失败时 `videosReady=true`、`videos=[]`、`videosLoad='failed'`。任何会「据 videos 删文件」的逻辑,必须要求 `videosLoad==='ok'`。视频窗口现有的「有效集合为空不清」是更保守的兜底,可保留。
