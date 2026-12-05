# V2 · 评分与分析窗口 交接

> 状态:**进行中**(评分引擎 ✅ / 规则引擎 ✅ / `/insights` 页面 ⏳)
> 分支 `feat/v2-score`,worktree `../sendit-v2-score`,端口 5106。

## 1. 设计决策记录

主控验收时提出的问题与最终选择,写在这里,避免以后重新辩论一遍。

### 1.1 硬性质 P:难一级的线磨到底,不低于低一级的两把完攀
**定为硬约束。** `sendCoefFloor` 0.55 → 0.65。
代价:磨线惩罚从 −34% 降到 −22%,且 6 次以上完攀全部同分。
详见 `docs/handoff/v2-score-formula.md` §7.2。

### 1.2 「本月 vs 上月」在月初怎么处理
**选方案 2:本月已过天数 < 15 天时,只摆事实,`kind` 固定 `info`,不下任何判断,并在正文里说明「本月才过了 N 天,先别急着比」。**

**为什么不选方案 1(进度对齐,只比上月的前 N 天):**
- 进度对齐能修正「3 次 vs 整月 8 次」的量级失真,但**修不了根本问题**:月初 3 天的完攀率样本太小,3 条线路里差一条就是 33 个百分点。方案 1 会让数字看起来可比,反而更容易让人信一个不可信的判断。
- 攀岩有明显的时间分布(有人月初天天去、有人月底才有空),截取上月前 N 天会引入新的偏差,而这偏差对用户是不可见的。
- 方案 2 的代价是**每月前半个月这张卡片没有结论**——但一张说「先别急着比」的卡片,比一张说错「最近有点吃力,别硬顶」的卡片好。这张卡不是页面上唯一的卡,缺它不影响页面成立。

**附带修的一个问题:** 原来完攀率接近就说「差不多」,但次数 3 vs 8 时这句话盖掉了真正重要的信息(量变了)。现在 `monthVolumeRatio = 2`:两月次数差到 2 倍及以上,改说「完攀率两者接近,但次数差了 X 倍——先看量,再看质」。

**测试钉住:** 同一批数据分别在 `2025-06-05`(月初)和 `2025-06-28`(月末)跑,`kind` 必须不同、文案必须不同、月初的文案里不许出现「差不多/手感在回来/吃力」;次数差 2 倍时不许出现「差不多」;次数接近时才允许说「差不多」。

### 1.3 「磨线偏多」为什么不用评分算
硬性质 P 让 6 次以上完攀同分,评分**看不出**「磕 8 次」和「磕 30 次」的区别。这条规则直接用 `attempts` 原始统计(该级平均 vs 相邻级,比值 ≥1.5 且差 ≥2 次)。

### 1.4 规则为什么接受可选的 `today` 参数
「本月 vs 上月」「最近 6 周」这类规则依赖「今天是哪天」。不注入的话,测试会在月初/月末跑出不同结果。规则保留 `(sessions) => Insight | null` 的调用形态(第二参数有默认值),`collectInsights` 只传 sessions。

## 2. 对外暴露的函数

`src/lib/score.ts`
```ts
SCORE_CONFIG
scoreClimb(c) / scoreClimbs(cs) / scoreSession(s) / scoreDay(sessions)
dailyScores(sessions)
ratingAt(sessions, end?) / ratingSample(sessions, end?) / ratingSeries(sessions, weeks?)
currentRating(sessions) / ratingConfidence(sessions) / isTooThin(sessions)
sendCoef(a) / projectEffortMul(a) / climbKey(c) / normalizeGrade(g) / normalizeAttempts(a)
```

`src/lib/insights.ts`
```ts
INSIGHT_CONFIG
ruleGradePlateau / ruleMainGrade / ruleGrind / ruleFlashTrend
ruleAttendance / ruleBreak / ruleMonthCompare   // 每条 (sessions, today?) => Insight | null
collectInsights(sessions) / buildReport(sessions) => Report
```

## 3. 自测记录

_（页面完成后补）_

## 4. 契约缺口

- 无阻塞缺口。`Climb.routeId` 已在 V2 契约里,评分去重直接用了。
- 想提的需求:**记录时引导用户填线路名或岩点颜色**。没有这些线索的老记录,系统分不清「5 条同难度线路」和「1 条线路记了 5 遍」(公式文档 §6.3)。

## 5. 已知问题

- 评分公式的绝对值仍是草案,未用真实数据校准(`docs/tools/score-calibrate.mjs` 就是为此准备的)。
- §6.8 的空名额填充漏洞未修(2 条好线 + 3 条热身会比只有 2 条好线多 +51.7%),决定先接受。
- 不同岩馆的 V 级不可比,评分不跨馆归一化——这是真实偏差,不是 bug。

## 6. 还可以更好的 3 件事

1. **评分口径应该跟视频挂上钩。** 现在「有视频的线」和「只是记了一笔的线」在评分里完全等价。V3 接入视频后,可以给「有视频佐证的完攀」一点额外权重,或者至少在评分牌上标注「其中 N 条有视频」。
2. **insights 的阈值应该从真实数据里长出来,而不是我拍的。** 现在「停滞 6 周」「断档 1.5 倍」都是估的。等有 20+ 个真实用户的导出数据,可以看分布再定。
3. **`rating` 缺一个「基数说明」。** 用户看到 1454 不知道这是什么概念。可以给一个相对参照,比如「相当于连续 N 天打出 V5 flash」——但必须先确认评分公式,否则参照会跟着变。
