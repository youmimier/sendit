# V2 · 换线日历窗口任务书 — 换线批次 + 线路 + 日历页

**先读**:`docs/ROADMAP-V2.md`、`docs/CONTRACTS.md`(**第 10 节 V2 契约,已冻结**)、`docs/QUALITY.md`。
**分支**:`git fetch origin && git worktree add ../sendit-v2-cal -b feat/v2-cal origin/v2-dev`(**从 `v2-dev` 拉,不是 `main`**)。worktree 里把 `node_modules` 符号链接到主仓库。dev 端口用 **5107**。
**你的目录(只能动这些)**:`src/pages/Calendar/`(整页替换 `ComingSoon` 占位)、`src/features/routes/`(组件 + 纯逻辑 + 测试)。
**不要动**:`types.ts`、`store/index.ts`、`routes.tsx`、`BottomNav`、`pages/Log/`、`pages/History/`、别的页面。缺 API → 写进交接文档提需求。
**不新增依赖。** 入口已经存在:历史页顶部的「换线日历」→ `/calendar`。

## 背景
抱石馆会定期「换线」:把某面墙的旧线拆掉,上一批新线。用户想记录:哪面墙什么时候换了线、这批线有哪些、自己爬到了哪几条。数据模型已冻结(见契约 10):
- `RouteSet { id, gym, wall?, setDate, teardownDate?, note? }` — 一批换线;`teardownDate` 空 = 还在墙上
- `Route { id, routeSetId, label, grade, holdColor? }` — 属于某批
- `Climb.routeId?` — 一条攀爬记录指向某条线路
- store 方法:`addRouteSet / updateRouteSet / removeRouteSet / addRoute / updateRoute / removeRoute`(删批次会级联删线路并清掉 `Climb.routeId`;**这些规则 store 已处理,UI 不用重复做**)

## 任务清单

### A. 纯逻辑 `src/features/routes/`(先做,带单测,单独提交)
- `routeProgress(sessions, routes)`:每条线路的**爬过几次、最好成绩(Flash/完攀/只是爬过/没爬过)**。成绩判断要和 `normalizeClimb` 的不变量一致(flash=1 次;send≥2;project=未完成)。
- `setProgress(routeSet, routes, sessions)`:这一批共 N 条,完攀了 M 条,Flash 了 K 条。
- `wallStatus(routeSets, today)`:每个「岩馆 + 墙」当前是哪一批、上墙多少天;**哪些批次在墙上(`teardownDate` 空或在今天之后)**。
- 日历数据:按月给出「哪些日子有换线(上墙)/ 拆线 / 我去爬过」。
- 必测:空数据、一批 0 条线路、同一线路爬多次取最好成绩、拆线日期早于上墙日期(**输入非法时要有明确处理:拒绝或自动纠正,写进交接**)、跨月跨年、`wall` 为空的批次。

### B. 日历页 `/calendar`
- **月视图日历**:每个格子是「岩点」而不是方块(参考 `features/charts/Heatmap`)。三种标记要一眼区分:**上墙日**、**拆线日**、**我去爬过的日子**。点某天弹出该天详情(那天上了什么批次、我爬过哪次,可跳 `/session/:id`)。
- **「墙上现在有什么」区**:每面墙一张带胶带的卡片:这批上墙多少天、共几条、我完攀几条(进度条用「向上攀爬的线」形态,不要普通进度条)、距离预计拆线还有多久(如果填了)。
- **批次详情**:点进某一批看它的线路清单,每条线显示难度徽章(`GradeBadge`)、岩点颜色、我的最好成绩、爬过几次。
- **新增/编辑**:新增换线批次(岩馆、墙、日期、备注)、给批次加线路(难度、颜色、名称)、标记拆线。表单用 `@/ui/Sheet`,**不依赖键盘输入也能完成**(岩馆可从历史记录里选)。批量添加线路要快(连续添加,难度默认沿用上一条)。
- 删除批次要二次确认(`@/ui/ConfirmDialog`),并说明「线路会一起删,攀爬记录保留」。
- 风格同 `/history`、`/stats`:撞色色块、贴纸、撕纸边,**不许像日历 App 或后台表格**。空状态要有个性(PLAN.md 语气)。

### C. 给记录流用的组件(只出组件,不接入)
- 在 `features/routes/` 里做一个 `RoutePicker`:props 极简(当前岩馆、已选 routeId、onPick),列出这个岩馆「还在墙上」的线路,按难度/颜色筛选。
- **不要去改 `pages/Log/`**。接入记录流由主控另派,你只需在交接文档里写清楚怎么挂。

## 验收
- `npx tsc --noEmit`、`npm run build`、`npm test` 全绿,无 warning。
- 375×812 与 390×844 无横向溢出,触摸目标 ≥ 44px。
- 截图并**亲眼看**:空 / 一面墙一批线 / 多面墙多批 + 构造数据(一批 60+ 条线、一个月内多次换线),各一张;表单 Sheet、删除确认各一张。合并成联系图看,不要反复整页截。
- **用 `loadDemo` 会清空换线数据**(契约 10.2),自测时要自己构造换线数据:通过 `window.__store.getState().addRouteSet(...)` 灌入,写成可复用脚本放进 `docs/tools/`。
- 交接文档 `docs/handoff/v2-cal.md`:做了什么 / 对外暴露的组件与函数 / 自测记录 / 契约缺口 / 已知问题(诚实)/ 还可以更好的 3 件事 / `RoutePicker` 接入记录流的说明。

## 预算意识(token 额度有限)
- 顺序:**A 逻辑 + 测试 → 提交并通知主控 → B 页面 → C 组件**。
- 截图克制。卡住超过两轮就写进交接文档并停下来问主控,不要空转。
