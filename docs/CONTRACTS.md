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
```css
:root{
  --c-black:#0B0B0B; --c-ink:#161616; --c-paper:#F2EEE3; --c-white:#FFFFFF;
  --c-neon:#C6FF00;  --c-orange:#FF5A1F; --c-blue:#2B4BFF;
  --c-neon-dark:#8DB800; --c-grey:#8A867B;
  --bd:3px solid var(--c-black);
  --shadow-hard:4px 4px 0 var(--c-black);
  --shadow-hard-sm:2px 2px 0 var(--c-black);
  --r-sm:6px; --r-md:12px; --r-pill:999px;     /* 圆角克制,多用直角+偶尔大圆 */
  --sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px; --sp-5:24px; --sp-6:32px;
  --f-display:'Anton','ZCOOL QingKe HuangYou',sans-serif;
  --f-cn-display:'ZCOOL QingKe HuangYou','Anton',sans-serif;
  --f-hand:'Permanent Marker',cursive;
  --f-mono:'Space Mono',monospace;
  --f-body:'Noto Sans SC',system-ui,sans-serif;
  --nav-h:72px; --safe-b:env(safe-area-inset-bottom);
}
```
难度配色函数:`gradeColor(g)` 在 `lib/grades.ts`:0–2 neon / 3–4 blue / 5–6 orange / 7+ black(文字用 neon)。
页面默认底色:**黑底 + 纸白撕纸区块** 交替;不得使用渐变与大面积灰色。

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
