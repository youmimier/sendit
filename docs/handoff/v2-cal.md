# 换线日历窗口 · 交接

分支 `feat/v2-cal`(从 `origin/v2-dev` 拉出),worktree `../sendit-v2-cal`。
任务书:`docs/briefs/V2-calendar.md`。契约:`docs/CONTRACTS.md` §10。

## 1. 做了什么

**A · 纯逻辑(先做、单独提交 `86e10f7`)**

`src/features/routes/logic.ts`,28 条单测在 `logic.test.ts`:

| 函数 | 作用 |
|---|---|
| `routeProgress(sessions, routes)` | 每条线路:爬过几次、累计尝试、最好成绩(flash > send > project)、第一次拿到最好成绩的日期、最近一次爬 |
| `setProgress(routeSet, routes, sessions)` | 这一批共 N 条、完攀 M、FLASH K、至少爬过 T、累计尝试 |
| `wallStatus(routeSets, today)` | 按「岩馆 + 墙」分组;`current` = 墙上最新一批;每批带上墙天数、距预计拆线天数、`future`、`suspect` |
| `isOnWall / availableRoutes` | 单个批次在不在墙上;墙上所有线路(给 RoutePicker) |
| `monthMarks(ym, routeSets, sessions)` | 整月每天:上墙的批次 / 拆线的批次 / 我去爬过的记录 id 与条数 |
| `monthGrid(ym)` | 月视图布局,周一开头、前后补 null、长度是 7 的倍数 |
| `activeMonths` | 有换线或攀岩的月份,降序 |
| `checkRouteSet / effectiveTeardown / isValidDateStr / daysBetween` | 校验与读取侧纠正(见第 4 节) |

**B · 日历页 `/calendar`**(整页替换了 `ComingSoon` 占位)

- 月视图:每格是岩点而不是方块。**荧光岩点 = 上墙,橙色岩点 + 右上角打叉 = 拆线,纸白方块 = 我去爬过**,今天虚线框。点有事件的日子弹层:那天上了哪些批次、拆了哪些、我爬了哪几次(可跳 `/session/:id`)。
- 「墙上现在有什么」:一面墙一张带胶带的卡片,上墙天数、共几条、完攀 / FLASH、预计拆线倒计时,进度条是**向上的线路**(5 个岩点,爬上去的亮起来),不是普通进度条。已拆的墙折叠在「已经拆掉的 N 面墙」里。
- 批次详情(SHEET):线路清单(难度徽章 / 颜色 / 最好成绩 / 爬过几次 / 删单条)、快速加线路(难度默认沿用上一条,连点连加)、标记拆线 / 取消拆线、编辑、删除。
- 删除批次二次确认,文案写明「线路会一起删,攀爬记录保留」;删单条线路也有二次确认。
- 新增 / 编辑批次:岩馆和墙都能从历史记录里点选(不依赖键盘也能填完),日期用原生 date 选择器,拆线日期 `min` 锁在上墙日,非法输入内联报错且不放行。
- 页尾纸白撕条 + 归档月份快捷跳转 + 回历史页的入口。

**C · RoutePicker**(`src/features/routes/RoutePicker.tsx`,只出组件、未接入)

## 2. 对外暴露的东西

```ts
// @/features/routes  (统一出口 src/features/routes/index.ts)
<RoutePicker gym?: string value?: string|null onPick(routeId: string|null) today?: string />
routeProgress / setProgress / wallStatus / isOnWall / availableRoutes
monthMarks / monthGrid / activeMonths
checkRouteSet / effectiveTeardown / isValidDateStr / daysBetween / todayStr
RESULT_LABEL / RESULT_RANK / HOLD_COLORS / holdColorClass / holdColorLabel
// 类型:RouteProgress SetProgress WallBatch WallGroup DayMark EffectiveTeardown RouteSetCheck BestResult
```

页面私有组件(在 `pages/Calendar/`,没往外暴露):`MonthGrid`、`WallCard`、`SetSheet`、`SetFormSheet`。
**没有改动** `types.ts` / `store/index.ts` / `routes.tsx` / `BottomNav` / `pages/Log` / `pages/History`。

## 3. 自测记录

工具:`docs/tools/shot-cal.py` + `docs/tools/cal-seed.js`(因为 `loadDemo` 会清空换线数据,必须自己灌)。
`cal-seed.js` 提供三种模式:`empty` / `wall`(一面墙一批 7 条)/ `multi`(2 家馆 5 面墙,含一批 62 条、一个月内多次换线、一个预计拆线日、一个未来批次、一面已拆的墙)。

看过的图(375×812 除注明外):

| 场景 | 结论 |
|---|---|
| `multi` 首屏 | 日历三种标记一眼可分 |
| `multi` 墙体列表 | 3 张卡片,向上线路的岩点点亮数与完攀数一致 |
| `multi` 页尾(滚动 1900) | 撕纸条 + 归档月份 + 页脚 |
| `wall` | 单墙单批 |
| `empty` | 空状态文案与「记第一批换线」 |
| 批次详情 Sheet | 线路清单 / 加线路区 |
| 新增表单 Sheet | 岩馆 / 墙 chips 可点选 |
| 删除确认 | 二次确认弹窗 |
| 某天详情 Sheet | 那天我去爬了 → 可跳记录 |
| `multi` @390×844 | 无横向溢出 |

**发现并修掉的问题:**
1. 日历格子宽度只有 ~41px,低于 44px 触摸目标 → 收紧容器内边距与格子间距,375px 下每格 44.7px。
2. 拆线日原来用整条黑杠划过格子,**把日期数字盖没了** → 改成岩点右上角打叉。
3. 批次详情底部三个按钮时「标记拆…」被截断 → 「标记拆线」移进正文做主按钮,底部只留「编辑这批 / 删掉」。
4. 表单里墙面 chips 横向滚动,最右一颗被裁成半截 → 改成自动换行。
5. 批次详情里塞了一条撕纸分隔,在弹层里看着像渲染残影 → 去掉。
6. 补了墙体卡片的入场动效(`prefers-reduced-motion` 下关闭)。

全程 `horizontal overflow px: 0`,`console problems: none`。

## 4. 契约缺口 / 需要主控裁决

**(a) 拆线日期早于上墙日期 —— 采用「写入拒绝 + 读取纠正」**

- 写入(`checkRouteSet`):返回 `{ok:false, error:'拆线日期不能早于上墙日期'}`,表单内联红条提示并拒绝保存。
- 读取(`effectiveTeardown`):**不抛异常**。把它收成「当天上墙当天拆」的 0 天批次,打 `suspect` 标记,详情页显示「日期存疑」。日期串本身写坏的,按「还在墙上」读,同样标记 `suspect`。
- 理由:导入的 JSON、老数据、用户先填拆线日再改上墙日,都可能已经存在脏数据;读取侧抛异常会让整页白屏,而静默丢弃又会丢数据。**改不改由用户决定,系统只做最保守的解读。**

**(b) 「在墙上」用 `teardownDate >= today`,即拆线当天仍算在墙上。**
任务书 §A 的字面是「空或在今天之后」。我按 `>=` 实现:那天才拆,当天日历里它还得显示,否则会出现「日历说今天拆,但页面上说这面墙没线」的矛盾。**如果你要严格 `>`,一句话我改**(`logic.ts` 的 `isOnWall` 一处)。

**(c) 未来批次不算「在墙上」。** 同理,`setDate > today` 的批次不进 `current`。

**没有提新字段/新方法的需求** —— 现有 store API 够用。

## 5. 已知问题(诚实)

1. **没有做 iOS 真机验证**,只在 Chromium 里量过。
2. **RoutePicker 没有在真实记录流里跑过**。自测时临时挂在日历页底部截了一张(tag 前已还原),`pages/Log` 一行没改。真接入后的问题(和难度选择器的联动、Sheet 里放不放得下)得接入的人再验。
3. **月份只能 ‹ › 一天一天翻**(底部归档给最近 8 个月的快捷跳转),没有年月选择器。翻到很早的月份比较费劲。
4. **日历上未来日期的上墙批次也按荧光岩点亮着**,和「已上墙」长得一样。墙体卡片里 `future` 是不算在墙上的,但日历没做区分。
5. **加线路每加一条写一次 localStorage**(zustand persist)。62 条的批次连点 62 次,实测不卡,但没在低端机上验过。
6. **颜色色板在 `features/routes/colors.ts` 里重复了一份**(W2 在 `features/log/ui.tsx` 里也有一份),窗口边界不互通,建议主控上收到 `ui/`。
7. **删除单条线路 / 删除批次都没有撤销**,只有二次确认。
8. 页面**没有图表入场动画**(只有卡片入场 + `:active` 反馈)。如果按 QUALITY §3「图表入场」逐条抠,这里会被挑。

## 6. RoutePicker 怎么挂进记录流

```tsx
import { RoutePicker } from '@/features/routes';

const [routeId, setRouteId] = useState<string | null>(null);
<RoutePicker gym={session.gym} value={routeId} onPick={setRouteId} />
```

- `gym` 传当前这次攀岩的岩馆;留空 = 所有岩馆。**建议传**,不然会把别家馆的线也列出来。
- `value` 传已选 routeId(没有就 `null`);`onPick(null)` 表示取消线路。
- 组件自己从 store 读 `routeSets / routes / sessions`,**不需要额外 props,也不发请求**。
- 只列「还在墙上」的线路(`availableRoutes`),按难度降序;顶部两行筛选:难度、颜色。
- 落地建议:在 `ClimbComposer` 的难度选择下面折叠一行「挂到哪条线(可选)」,点开展开 RoutePicker;保存时把 `routeId` 传给 `addClimb`(`NewClimb` 已经带 `routeId`),**不需要改 store**。
- 没有登记任何线路时,组件显示一句「墙上还没登记线路。等你去「换线日历」记一批,这里就能选了。」——不会渲染空列表。
- 样式是纸白底 + 黑描边,`min-height` 全部 ≥44px,配色只用 token。

## 7. 还可以更好的 3 件事

1. **日历应当能「一眼看到墙上还剩几条没爬」**。现在要点进批次详情才知道。可以在格子里加一个极小的进度环,或者把「墙上这批还剩 N 条没上」做成页面上的第二个大数字。
2. **换线动作本身没有反馈**。标记拆线之后完全可以来一个「把卡片撕下来」的动效(纸片掉落 + 撕纸声视觉),这比任何文案都更能说明发生了什么。现在只有一个 toast。
3. **线路应该能重排 / 批量删**。62 条的批次现在只能一条条加、一条条删;真实场景里馆里换线一次几十条,录入成本太高。一个「批量粘贴『V4 红 / V5 蓝』文本」的入口能把录入时间砍掉一大半。
