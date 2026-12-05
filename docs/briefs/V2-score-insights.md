# V2 · 评分与分析窗口任务书 — 表现评分 + 规则分析报告 + 趋势

**先读**:`docs/ROADMAP-V2.md`(第 5 节)、`docs/CONTRACTS.md`(第 5 节 stats API、第 10 节 V2 契约)、`docs/QUALITY.md`。
**分支**:`git fetch origin && git worktree add ../sendit-v2-score -b feat/v2-score origin/v2-dev`(**从 `v2-dev` 拉,不是 `main`**)。worktree 里把 `node_modules` 符号链接到主仓库(见 CONTRACTS)。dev 端口用 **5106**。
**你的目录(只能动这些)**:`src/lib/score.ts`(+测试)、`src/lib/insights.ts`(+测试)、`src/features/insights/`、`src/pages/Insights/`(整页替换 `ComingSoon` 占位)。
**不要动**:`types.ts`、`store/index.ts`、`routes.tsx`、`BottomNav`、`stats.ts`、别的页面。缺函数 → 写进交接文档提需求;需要的统计自己在 `lib/score.ts` / `insights.ts` 里算。
**不新增依赖。** 入口已经存在:数据页顶部的「分析报告」→ `/insights`。

## 先说三条红线(违反 = 整体打回)
1. **只看记录数据,看不出动作。** 报告里**不许**出现「脚法不好」「重心偏高」「发力不对」这类需要看视频才能下的结论,也不许暗示 AI 看过你的攀爬。所有结论必须能指到具体数字(证据)。
2. **叫「表现评分」,不叫「技术评分」。**
3. **数据太少时老实说「还不够判断」**,不许硬编建议。每条规则都要有最小数据门槛。

## A. 评分引擎 `src/lib/score.ts`(**先做,先出方案文档,再写代码**)

**第一步(不写代码)**:把公式方案写进 `docs/handoff/v2-score-formula.md`,包含:基础分表、结果系数、取前 N 条的规则、滚动窗口、**你为什么这样设计**、**会被怎样刷分以及如何防**。提交后通知主控,主控会拿它给用户看。**用户确认前,不要把数值当成最终。**

设计目标(必须满足,并用测试证明):
- 越难的线分越高,V 级之间差距随难度拉开(V0 到 V8 不是线性)。
- 同一难度:Flash > 完攀(尝试越多越低,但有下限)> 未完成(只给很小的努力分)。
- **不能靠刷量涨分**:单次攀岩只取得分最高的前 N 条求和(N 暂定 5,可配置)。
- 个人评分 = 近若干周的滚动值,用来画成长趋势;**无数据返回 `null`,不是 0**。
- **所有数值放在一个导出的 `SCORE_CONFIG` 对象里**,不许散落在函数里。后面要用用户真实数据调参。

建议 API(可调整,写进交接):
`scoreClimb(c: Climb): number` · `scoreSession(s: Session): number` · `ratingSeries(sessions, weeks?): {weekStart:string; rating:number|null}[]` · `currentRating(sessions): number|null`

必测的性质(属性测试风格):单调性(难度↑分↑)、Flash≥完攀≥未完成、前 N 条上限(多加一堆低难度线总分不变)、空数据 `null`、`attempts` 极端值(1 / 100)、V0 与 V12 边界、`project` 不会出现负分。

**调参支持**:写一个小脚本 `docs/tools/score-calibrate.py` 或 `.ts`,读用户导出的 `sendit-*.json`(见设置页「导出 JSON」),打印每场分数与周评分。用户之后会拿自己的真实数据试算。

## B. 分析规则引擎 `src/lib/insights.ts`
每条规则是一个**纯函数**:`(sessions) => Insight | null`。`Insight` 至少含:`id`、`kind`(`'good'|'watch'|'info'`)、`title`、`body`(人话)、`evidence`(用到的具体数字,UI 要展示)、`minData`(门槛说明)。

至少实现这几条(能算就算,不够门槛返回 null):
- **难度停滞**:最高完攀 N 周没涨。
- **主战场**:完攀最多的 V 级,以及「下一级」的尝试/完攀对比。
- **磨线偏多**:某个 V 级平均尝试次数明显高于相邻级别。
- **Flash 率变化**:近 4 周 vs 之前。
- **出勤规律**:最常去的星期几;最近是否断档(对比自己的历史节奏)。
- **本月 vs 上月**:次数、完攀率、最高完攀。
- 汇总函数 `buildReport(sessions): { rating, series, insights[], tooThin: boolean }`;`tooThin` 为真时页面只显示「再爬几次就能看出趋势」的引导。

必测:空数据、1 次、跨月、跨年、所有记录都是 `project`、只有 1 个难度、极端 attempts。每条规则门槛前后各一个用例。

## C. 页面 `/insights`(整页替换占位)
- 风格同 `/stats`(撞色色块、超大数字、贴纸、撕纸边),**不许像 Excel 或后台报表**;建议用**一张大「评分牌」**做主视觉(超大数字 + 趋势小折线 + 一句人话),下面是几张带胶带的「教练便签」。
- 评分趋势图:手写 SVG,复用 `src/features/charts/` 的风格(可参考 `GrowthLine`),**入场动画 + `prefers-reduced-motion` 降级**。
- 每条建议卡:标题、一句话结论、**「依据」折叠区展示 evidence 数字**。`watch` 类用橙色,`good` 用荧光绿,`info` 用纸白。
- 文案:年轻、有一点自嘲(见 PLAN.md 语气),但**结论要克制、不绝对**(用「看起来」「可能」,不用「你就是」)。
- 页面底部一行小字:「这份分析只来自你记录的数字,看不到你的动作。」
- 空 / 数据太少 / 正常 / 极端(V12、单条、100+ 条)四种状态都要好看。

## 验收
- `npx tsc --noEmit`、`npm run build`、`npm test` 全绿,无 warning。
- 375×812 与 390×844 无横向溢出,触摸目标 ≥ 44px。
- 截图并**亲眼看**:演示数据 / 空数据 / 数据太少(只 1~2 次)/ 极端数据,各一张;合并成联系图看,不要反复整页截。
- 红线 1~3 逐条自查,写进交接。
- 交接文档 `docs/handoff/v2-score.md`:做了什么 / 对外暴露的函数 / 自测记录(哪些图、发现并修了什么)/ 契约缺口 / 已知问题(诚实)/ 还可以更好的 3 件事。

## 预算意识(token 额度有限)
- 顺序:**公式方案文档 → 通知主控 → 评分引擎 + 测试 → insights + 测试 → 页面**。不要一次铺开。
- 截图克制。卡住超过两轮就写进交接文档并停下来问主控,不要空转。
