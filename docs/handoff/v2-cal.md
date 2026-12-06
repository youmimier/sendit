# 换线日历窗口 · 交接

---

# T2 追加单 · 文字对比度(`feat/v2-cal-3`)

## 1. 最严重的那处:月历未来日期

原来 `MonthGrid.module.css` 的 `.num` 是 `rgba(242,238,227,.42)`,未来日期再叠一个 `.future .num { opacity: .5 }`,实测 **1.83:1** —— 15–31 号基本读不出来。

改法(**没有靠把字调淡来表示「未来」**):

| 状态 | 改成什么 |
|---|---|
| 数字本身(所有日子) | `color: var(--c-mute-on-dark)`(6.13:1) |
| 已过 | 什么都不加 |
| 今天 | 荧光虚线框(原样保留) |
| 未来 | `.future::after` 一条 2px 的短下划线(装饰,`opacity:.6`),图例里新增一条「— 还没到」 |

`.future` 上的 `opacity` 已删除。三种状态现在靠**线型**区分,不靠深浅。

## 2. 改了哪些地方、用了哪个 token

`--c-mute-on-dark` = 深底(chrome/页面底色)上的次级文字;`--c-mute-on-light` = 纸白 / 白底上的次级文字。

| 文件 | 处数 | token |
|---|---|---|
| `MonthGrid.module.css` | 2(`.num`、`.wd`) | 均 `--c-mute-on-dark` |
| `Calendar.module.css` | 17(`.sub` `.monthCn` `.legendItem` `.monthEmpty` `.sectionKicker` `.sectionMeta` `.deadSummary` `.deadRow` `.deadGym` `.deadDate` `.archiveEmpty` `.footnote` `.emptyText` = dark;`.archive .sectionKicker` `.archiveCount` `.dayLabel` `.dayEmpty` = light) | 深底 13 / 浅底 4 |
| `WallCard.module.css` | 4(`.gym` `.meta` `.hard` `.date`) | 全 `--c-mute-on-light` |
| `SetSheet.module.css` | 13(`.titleGym` `.sub` `.sumItem` `.note` `.adderHint` `.pasteHint` `.previewHead` `.empty` `.bestNone` `.times` `.del` + 两个 `::placeholder`) | 全 `--c-mute-on-light` |
| `SetFormSheet.module.css` | 2(`.label`、`.input::placeholder`) | 全 `--c-mute-on-light` |
| `RoutePicker.module.css` | 4(`.empty` `.none` `.setName` `.bestNone`) | 全 `--c-mute-on-light` |

顺手把原本用 `var(--c-grey)` 当浅底次级文字的地方(`.titleGym` `.sub` `.times` `.dayLabel` `.dayEmpty` `.bestNone`)一起换成了 `--c-mute-on-light` —— `--c-grey`(`#8a867b`)在纸白上只有 **3.05:1**,本来就该换,只是 axe 在 `/calendar` 的默认状态下没渲染到它们。

**目录里现在没有任何 `rgba()` 文字色**,剩下的 `rgba(11,11,11,.3)` 只用在**虚线边框**上(`.bestNone` 的框、RoutePicker 的框),不是文字。

## 3. 刻意保留低对比的地方(以及为什么)

1. **`.future::after` 的短下划线**(`opacity: .6`):装饰性标记,不是文字。它承担的「这是未来的日子」信息,靠日期本身也能判断,不是唯一线索。
2. **两处 `border-color: rgba(11,11,11,.3)` 虚线框**:装饰边框,框里的文字都已经是 `--c-mute-on-light`。
3. **`.card` 的入场动画**(`opacity: 0 → 1`):动画过程,不是静态低对比;`prefers-reduced-motion` 下由 `base.css` 全局规则直接关掉。
4. **`.cell` 的透明边框** + `.today` 的荧光虚线:线条本身不承载文字信息。

## 4. 自测

- axe-core `/calendar`(`window.__calSeed('multi')`)`color-contrast`,五个状态全 **0 条**:页面首屏 / 滚动到墙体区 / 批次详情弹层 / 批量粘贴预览 / 新增表单弹层。
- 375×812 截图(12 月,今天 6 号):1–6 号无框、6 号荧光虚线、7–31 号短下划线,数字全部可读;图例新增「— 还没到」,仍在一行内。
- `tsc` 干净、`build` 无 warning、`npm test` **311 条全绿**;`prefers-reduced-motion` 与其它日历样式未改动。
- 截图:`/tmp/t3-cal3.png`(整页)、`/tmp/t3-contact.png`(墙体 + 归档 + 弹层联系图)。

## 5. 已知问题

1. **`RoutePicker` 没有在 `/calendar` 里渲染**,所以 axe 那一轮没覆盖到它。这三处(`.setName` `.none` `.bestNone`)是按同一规则机械替换的(`#5e5c57` 在白底 6.68:1),但没有截图亲眼看 —— 它挂在记录页的弹层里,属于另一个页面的验收范围。要看的话临时挂到 `/calendar` 再截一次即可。
2. **未来日期的短下划线是「弱提示」**,不是强标记。如果你觉得还不够一眼,可选方案是给未来日期加一圈比今天更淡的点线框 —— 我先试过,25 个框会把日历变成格子表,和「不许像日历 App」冲突,所以改成了短下划线 + 图例说明。这条留给你定。
3. 色彩层级现在靠**字号 / 字重**拉开,不再靠灰阶深浅,所以次级文字整体比之前**更亮一点**(比如卡片上的岩馆名、日期)。这是规则要求的取舍,不是走样。

---

分支:第一轮 `feat/v2-cal`(已合并进 `v2-dev`),第二轮 **`feat/v2-cal-2`**(从 `origin/v2-dev` 重新拉出)。
worktree:`../sendit-v2-cal`。任务书:`docs/briefs/V2-calendar.md`、`docs/briefs/V2-next.md` 的 T2。契约:`docs/CONTRACTS.md` §10。

---

# T2 · 换线录入提效(第二轮)

目录仍然只有 `src/features/routes/` 和 `src/pages/Calendar/`;`features/log/`、`types.ts`、`store`、`routes.tsx` 一行没动。
`RoutePicker` 的 props 与行为**完全没变**(记录页 `ClimbComposer.tsx` 用的 `gym / value / onPick` 三个 prop 原样),这一轮只新增文件。

## 1. 批量粘贴录线路

入口:批次详情 →「加线路」→ 右上角切到**批量粘贴**。

- 解析器 `src/features/routes/parse.ts` 的 `parseRouteText(text, opts)`,**纯函数、不写数据**,只返回 `{routes, issues, total, truncated}`。
- 写法(大小写、全角、空格都不敏感,NFKC 归一化):
  `V4 红 / V5 蓝 / V3 黄`(一行多段,`/ , ，、; |` 都能分段)、`#07 V6 黑`(顺序无所谓)、`V4红色`(连写)、`Ｖ４　红`(全角)。
- **先预览再确认**:边打边出预览(能写入几条 · 几段没认出来 · 几处提醒 + 每条线路的难度/颜色/编号),按「写入 N 条」才落库。
- **不悄悄丢东西**:解析失败的段进 error 列表,写明「第几行第几段 · 原文 · 原因」;解析成功但有小问题的进 warning(未知颜色、名称超长);点了 error 行会把光标送回文本框直接改。写入时只写能解析的那些,提示里会说「N 段没写,改完再粘一次」。
- 名称留空时按现有条数补 `#N`,和手动加线路的编号规则一致。

## 2. 墙卡片第二个大数字

「这批还剩 N 条没上」= `total - sent`(没完攀的都算:没爬过、还在磨的项目)。和「上墙天数」并排成两个大数字,数字底下画一道马克笔线(还剩 0 条时线变荧光色,文案变「条没上 · 全清了」)。

## 3. 选做:标记拆线的反馈动效

标记拆线后,批次详情的统计行末尾会**砸下来一张「已拆线」贴纸**(复用 `@/ui/Sticker` 的 `slam`),按钮同时翻成「标错了,这条线还挂着」可撤销。
`src/styles/base.css` 里已有全局 `prefers-reduced-motion: reduce` 规则(`animation-duration: .001ms !important`),所以这个动效天然遵守系统设置,不需要额外判断。

## 4. 测过的

- `parse.test.ts` **14 条**:一行多段、多行、连写、`V 4` 拆开、空行、全角空格/全角字母数字、未知颜色、V 级越界(带行号段号)、没有难度、名称超长截断、超过段数上限、纯空白输入、「坏行不影响好行」。
- 浏览器实测(playwright,375×812 与 **375×667**):
  - 粘贴 6 行(含 2 行坏数据 + 1 处未知颜色)→ 预览显示「6 条可以写入 · 2 段没认出来 · 1 处提醒」,坏行标出「第 3 行 / 第 4 行」;
  - 点「第 3 行」→ `document.activeElement` 的确是 TEXTAREA;
  - 点「写入 6 条」→ store 里 routes 80 → 86,6 条的 grade/holdColor/label 都对,文本框自动清空;
  - 375×667 下弹层高度 587px < 667,横向溢出 0,控制台 error/warning 全无。
- 截图:`/tmp/t2-paste.png`(预览)、`/tmp/t2-667-preview.png`(小屏)、`/tmp/t2-torn.png`(已拆线贴纸)、`/tmp/t2-wall.png`(两个大数字)。

## 5. 已知问题(诚实)

1. **弹层在 375×667 上要滚**:预览和「写入 N 条」按钮在批次详情的中段,62 条线路的批次里得往下滑一段才看得到按钮(弹层内部滚动,不超视口,但主操作不在首屏)。更好的做法是把「写入」放到底部固定 footer,但那样会和「编辑这批 / 删掉」抢一个位置,没做。
2. **解析器只认中文颜色字**(红橙黄绿蓝紫粉黑白)。写 `red`/`#ff0000` 会当成名称的一部分(并不丢,但也不认)。要不要支持英文是产品决定,没自作主张。
3. **一行多段靠 `/ , ，、; |` 分段**,如果线路名本身带斜杠(比如「12/13 号」)会被拆成两段 —— 拆出来的段如果没难度就进 error,用户能看见并改回去,但确实是个误伤场景。
4. 批量写入是**逐条 `addRoute`**,62 条会触发 62 次 persist 写 localStorage。实测不卡(62 条),但没在低端机上验过;真要做批量接口得改 store,归主控。
5. 「去改」只是把焦点送回文本框,**不会自动定位到那一行**(textarea 的时间点光标)。要做到精确跳行得换成逐行编辑的方案,超范围。

## 6. 还可以更好的 3 件事

1. 预览里让**能写入的和认不出的**分开排,给认不出的行一个「猜一个难度」的快捷补(props 里已经有 grade 候选),让用户点一下就修好,而不是回去重打。
2. 粘贴后**按颜色/难度自动分组编号**(红 1–8、蓝 9–15),馆里的线路本来就是这么贴标的。
3. 把「写入 N 条」提到固定 footer,并在写入后**保留原文**给用户核对(现在是清空,想再粘一遍得重打)。

---

# 第一轮:`feat/v2-cal`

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
| `overlapFix(group)` | 同一面墙 ≥2 批都挂着时,给出「把旧的标成已拆」的方案:拆线日 = 新一批上墙前一天,且不会早于该批自己的上墙日 |
| `suspectField(rs)` | 这批数据里哪个日期字段有问题(给「修正日期」聚焦用) |

> **第一轮验收被打回的两条(已补做,见 §3.1):** ①同墙多批都挂着时页面没有任何提示和出口;②`suspect` 只有一个贴纸、没有修正入口。第一条当时 `wallStatus` 已经把 `onWall` 数组算出来了,但**页面只用了 `current`,等于算完就扔**,第二条是我把一个"标签"当成了"处理"。两条都不算卡住,是我漏了。

**B · 日历页 `/calendar`**(整页替换了 `ComingSoon` 占位)

- 月视图:每格是岩点而不是方块。**荧光岩点 = 上墙,橙色岩点 + 右上角打叉 = 拆线,纸白方块 = 我去爬过**,今天虚线框。点有事件的日子弹层:那天上了哪些批次、拆了哪些、我爬了哪几次(可跳 `/session/:id`)。
- 「墙上现在有什么」:一面墙一张带胶带的卡片,上墙天数、共几条、完攀 / FLASH、预计拆线倒计时,进度条是**向上的线路**(5 个岩点,爬上去的亮起来),不是普通进度条。已拆的墙折叠在「已经拆掉的 N 面墙」里。
- 批次详情(SHEET):线路清单(难度徽章 / 颜色 / 最好成绩 / 爬过几次 / 删单条)、快速加线路(难度默认沿用上一条,连点连加)、标记拆线 / 取消拆线、编辑、删除。
- 删除批次二次确认,文案写明「线路会一起删,攀爬记录保留」;删单条线路也有二次确认。
- **同墙多批都挂着**(忘了标拆线):墙卡片上出现橙色警示条,写明「N 批都标在墙上,是不是忘了标拆线?旧的那几批还挂在墙上,进度会重复算」,并给「把旧的 N 批标为已拆」按钮;点了先弹 ConfirmDialog,把**每一批具体改到哪一天**逐行列出来,确认后统一写 `teardownDate`(默认取新一批上墙日的前一天,且不会早于该批自己的上墙日,保证过 `checkRouteSet`)。
- **日期存疑**:在墙上的批次,卡片右上角是贴纸按钮「日期存疑 · 改」;已拆的批次,在「已经拆掉的墙」列表里带「日期存疑 · 改」按钮(列表里只要有一批存疑就自动展开,不藏起来)。两条入口都直接打开 SetFormSheet 并**预填 + 聚焦出问题的日期框**,保存照常走 `checkRouteSet`。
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
overlapFix / suspectField                        // 第一轮补做的两条出口
parseRouteText / errorCount / issueWhere         // T2:批量粘贴解析(纯函数,不写数据)
// 类型:RouteProgress SetProgress WallBatch WallGroup DayMark EffectiveTeardown RouteSetCheck BestResult
//      ParsedRoute ParseIssue ParseResult ParseOptions
```

页面私有组件(在 `pages/Calendar/`,没往外暴露):`MonthGrid`、`WallCard`、`SetSheet`、`SetFormSheet`。
**没有改动** `types.ts` / `store/index.ts` / `routes.tsx` / `BottomNav` / `pages/Log` / `pages/History`。

## 3. 自测记录

工具:`docs/tools/shot-cal.py` + `docs/tools/cal-seed.js`(因为 `loadDemo` 会清空换线数据,必须自己灌)。
`cal-seed.js` 提供五种模式:

| 模式 | 造的数据 |
|---|---|
| `empty` | 清空 |
| `wall` | 一面墙一批 7 条 |
| `multi` | 2 家馆 5 面墙,含一批 62 条、一个月内多次换线、一个预计拆线日、一个未来批次、一面已拆的墙 |
| `forgot` | **同一面墙 3 批都没标拆线**(「忘了标拆线」) |
| `suspect` | **一个在墙上的批次拆线日写坏(`2026-13-40`)+ 一个已拆批次拆线早于上墙** |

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
| `forgot`(第二轮) | 橙色警示条 + 「把旧的 2 批标为已拆」 |
| `forgot` 的确认弹窗(第二轮) | 逐行列出「哪一批 → 拆线改成哪天」 |
| `suspect`(第二轮) | 卡片右上角「日期存疑·改」;已拆列表自动展开并带「日期存疑·改」 |
| 点「日期存疑」后的表单(第二轮) | 拆线日期框预填 + 聚焦;写坏的那种显示「已清空」提示,填反的那种直接显示「拆线日期不能早于上墙日期」 |

**发现并修掉的问题:**
1. 日历格子宽度只有 ~41px,低于 44px 触摸目标 → 收紧容器内边距与格子间距,375px 下每格 44.7px。
2. 拆线日原来用整条黑杠划过格子,**把日期数字盖没了** → 改成岩点右上角打叉。
3. 批次详情底部三个按钮时「标记拆…」被截断 → 「标记拆线」移进正文做主按钮,底部只留「编辑这批 / 删掉」。
4. 表单里墙面 chips 横向滚动,最右一颗被裁成半截 → 改成自动换行。
5. 批次详情里塞了一条撕纸分隔,在弹层里看着像渲染残影 → 去掉。
6. 补了墙体卡片的入场动效(`prefers-reduced-motion` 下关闭)。
7. (第二轮)**把写坏的日期串直接塞给原生 `<input type="date">`,控制台报 warning**:`The specified value "2026-13-40" does not conform to the required format`。QUALITY 明令无 warning,已改成:打开表单时把写坏的串清空,并在表单里用荧光条说明「原来那个值写坏了,已经清空,重填或留空(表示还在墙上)」,`value` 也加了 `isValidDateStr` 兜底。现在两条路径都 `console problems: none`。

全程 `horizontal overflow px: 0`,`console problems: none`。

### 3.1 第一轮验收打回的两条(已补)

| 打回项 | 补的做法 | 覆盖 |
|---|---|---|
| 同墙 ≥2 批都挂着,页面无提示无出口 | `overlapFix()` 给出方案 → 卡片橙色警示条 + ConfirmDialog(逐行列出改动)→ `updateRouteSet` 逐批写拆线日 | 单测 3 条(`overlapFix` 正常/同日/单批)+ `forgot` 模式截图 |
| `suspect` 只有标签没有出口 | 卡片贴纸按钮 + 已拆列表按钮,两处都打开预填并聚焦的表单,保存走 `checkRouteSet` | 单测 1 条(`suspectField`)+ `suspect` 模式两条路径截图 |

这两条第一轮**不是卡住,是我漏了**:`wallStatus` 明明把 `onWall` 数组算出来了,页面却只用了 `current`;`suspect` 也只当成了一个贴纸文案,没做出口。已写进「已知问题」的教训里。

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
9. **「把旧的标为已拆」是一次改多条的批量写**,没有撤销;ConfirmDialog 里已经把每条改成什么日期列出来了,但点下去之后只能一条条再改回来。
10. **教训(第一轮)**:我把"逻辑里算出来了"当成"做完了",把"有个贴纸"当成"处理了"。`onWall.length > 1` 和 `suspect` 都属于**数据自相矛盾**这一类,而自相矛盾恰恰是最需要给用户出口的地方 —— 只标不修等于把问题留在界面上。以后凡是算出「异常状态」,必须同时回答「用户点哪里能修」。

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
