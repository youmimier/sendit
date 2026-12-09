# 数据质量:评分校准 + 体感过期 — 方案

**分支**:`chore/data-quality`(基于 `origin/v2-dev` @ `f14df7c`)
**性质**:**只出方案,不改 `src/`**。下面每条都标了「现在能不能做」。
**执行**:`sendit-6b`

---

## 0. 范围

| 议题 | 本文档 | 状态 |
|---|---|---|
| 评分 `score.ts` 校准 | §2 | 方案,前置条件未满足 |
| 改难度后 `feel` 过期 | §3 | 方案,可以立刻做 |
| 岩馆名归一 | §4 | **已由 R4 覆盖**,不重复 |

---

## 1. 现状盘点

### 1.1 评分:哪些数字是估的

`SCORE_CONFIG` 里每个值的来源不一样,校准时要分开对待:

| 参数 | 当前值 | 来源 | 能不能靠数据定 |
|---|---|---|---|
| `gradeBase` | `[100…2500]` | **手写查找表,纯估** | 能,但需要真实数据 |
| `sendCoefFloor` | 0.65 | **有依据**:由硬性质 P 反推的下界 ≈0.641 | 不用再调 |
| `sendCoefMax` / `sendCoefDecay` | 0.95 / 0.12 | 估 | 能,但主观 |
| `projectBase` / `projectPerGrade` | 12 / 3 | 估 | 能,但主观 |
| `projectEffortSteps` | 3 次×1.25、5 次×1.5 | 估 | 能,但主观 |
| `dailyClimbLimit` | 5 | **产品拍板** | 不该由数据定 |
| `rollingWeeks` / `ratingTopDays` | 8 / 6 | **产品拍板** | 不该由数据定 |
| `ratingMinDays` / `ratingOfficialDays` | 2 / 3 | **产品拍板** | 不该由数据定 |

**结论:真正需要校准的只有 `gradeBase` 和几个系数;窗口/门槛是产品决定,别拿数据去动。**

### 1.2 体感过期

`feel`(`soft` / `fair` / `hard`)的语义是「**相对记录时那个 grade** 偏软/相当/偏硬」。
它存在 `Climb` 上(`types.ts:32`),但**没有记录它当时对应哪个 grade**。

改 grade 的入口只有两处,都走同一个 `ClimbEditor`:

- `src/pages/Log/index.tsx:469`
- `src/pages/SessionDetail/index.tsx:219`

`ClimbEditor` 的保存逻辑(`ClimbEditor.tsx:44-56`)把 `grade` 和 `feel` 一起写:

```ts
const [feel, setFeel] = useState<ClimbFeel | null>(climb.feel ?? null);
...
onSave({ grade: draft.grade, ..., feel: feel ?? undefined });
```

**问题**:用户把 V4 改成 V6,`feel` 还是原来那个「相对 V4 偏硬」的判断,现在被当成「相对 V6 偏硬」。
语义漂移,而且**没有任何提示**。

**影响面**:只影响 `gymFeelStats` 的 soft/fair/hard 计数,**不影响评分**(评分只看 grade/result/attempts)。
所以严重度是「数据质量」,不是「算错分」。

---

## 2. 方案 A:评分校准

### 2.1 前置条件:**没有数据**

校准要拿用户真实的 `sendit-*.json` 跑 `docs/tools/score-calibrate.mjs`。
**本机现在一个真实备份都没有**(`~/Downloads` 和 home 下都没有 `sendit-*.json`)。

所以这条**现在做不了**,只能先把方法定下来,等数据。

### 2.2 校准的目标不是「分数好看」

要定清楚「校准对了」是什么意思,否则会调成「让数字看起来舒服」:

1. **排序正确**:同一个人水平涨了,评分该涨;退步了该跌。
2. **难度有区分度**:V6 的完攀要明显高于 V4 的完攀,但不能高到「一条 V6 顶十条 V4」。
3. **不鼓励刷量**:同一天记 20 条不该比记 5 条高太多(`dailyClimbLimit` 已经管住)。
4. **硬性质 P 不能破**:`send(V(g+1), 999 次) ≥ send(V(g), 2 次)` —— 这条是硬约束,调参时当回归测试跑。

### 2.3 拿到数据后怎么做

1. 收集 3–5 份真实备份(不同水平的人更好,只有一个人也行)。
2. `node docs/tools/score-calibrate.mjs <备份>` 看每场分与周评分分布。
3. 用 `--gradeBase=...` 之类覆盖参数试算,对比分布。
4. 定下新表 → 改 `SCORE_CONFIG` → 跑 `score.test.ts`(49 条,含硬性质 P)。
5. 用 `visual-verify` 之外的方式确认:历史评分变化幅度有多大。

### 2.4 风险:改 `gradeBase` 会让所有历史评分跳变

用户已经看到的数字会变。**这是必须提前说清的**:

- 如果只是微调(±10%),用户大概率无感;
- 如果大改,用户会觉得「我的分怎么掉了」。

**建议**:真要改,配一次「评分口径更新」的说明(设置页或战报页一行字),别静默改。
按「异常状态要给出口」的规矩,数字变了要能解释。

### 2.5 现在能做的部分

即使没数据,也能先做两件:

1. **把 `gradeBase` 的曲率做成可解释的**:现在是手写表,可以写成「每级 ×1.3」的等比数列再取整,
   调参时只改一个数。**但这会改变现有数值,需要拍板。**
2. **给 `score-calibrate` 加一个「无数据也能跑」的模式**:用 `loadDemo()` 的 16 周数据跑一遍,
   输出分布当基线,以后有真实数据时对比。**这个可以现在做,不碰 `src/`。**

---

## 3. 方案 B:改难度后 `feel` 过期

### 3.1 三个选项

| 选项 | 做法 | 代价 | 风险 |
|---|---|---|---|
| **A. 改 grade 时清空 feel** | `ClimbEditor` 里检测 `draft.grade !== climb.grade` → `setFeel(null)` | 用户要重标一次 | 丢数据,但**不会错** |
| **B. 保留但标记过期** | `Climb` 加 `feelGrade?: number`,记录标注时的 grade;聚合时只算 `feelGrade === grade` 的 | 要动 `types.ts` + 备份格式 | 最准确,但改动面大 |
| **C. 保持现状** | 什么都不做 | 0 | 语义持续漂移,越用越脏 |

### 3.2 推荐:**A**,理由

1. **符合「宁可漏,不可错」**:清空是「少一条样本」,保留是「一条错样本」。错样本会污染
   `gymFeelStats` 的结论,而结论是给用户看的。
2. **不动 `types.ts`、不动备份格式**:选项 B 要加字段,老备份没有这个字段,还得处理兼容。
3. **用户能理解**:改难度时体感被清掉,配一句提示「难度改了,体感需要重标」就行。

**代价**:用户改难度后要重新点一次体感。但改难度本来就是低频操作,可以接受。

### 3.3 具体做法(如果拍板 A)

- `ClimbEditor` 里:`draft.grade !== climb.grade` 时,`feel` 置空,并在体感区显示一行提示。
- **只改 `ClimbEditor.tsx` 一个文件**,`logic.ts` / `ClimbComposer` 不动。
- 单测:改 grade → 保存 → `feel` 是 `undefined`;不改 grade → 保存 → `feel` 保留。

### 3.4 判据

- 改难度后保存,`climb.feel === undefined`;
- 只改 attempts / note / 名字,`feel` 保留;
- `gymFeelStats` 里不会出现「V6 的线带着 V4 时代的体感」。

---

## 4. 岩馆名归一

**已由 R4 覆盖**(`fix/gym-normalize` → `v2-dev` `badd0e7` → `main` `a12be56`)。
`gymFeelStats` 现在按归一后的名字分组,记录页 chips 也去重了。本文档不重复。

---

## 5. 优先级建议

| 顺序 | 事项 | 现在能做? | 理由 |
|---|---|---|---|
| 1 | **§3 体感过期(选项 A)** | ✅ 能 | 改动小、风险低、能立刻止住数据变脏 |
| 2 | §2.5 校准工具的无数据基线模式 | ✅ 能 | 不碰 `src/`,为以后校准铺路 |
| 3 | §2 评分校准本体 | ❌ 缺数据 | 等真实备份 |

**理由**:体感过期是「每天都在产生脏数据」,越晚修脏得越多;评分校准是「数字不够准」,
但现在的公式至少是自洽的、有硬性质 P 兜底,不急着动。

---

## 6. 需要拍板

1. **§3 选 A / B / C?** 我推荐 A(改难度清空体感 + 提示)。
2. **§2.5 要不要现在做?** 给 `score-calibrate` 加 demo 基线模式,不碰 `src/`。
3. **§2.4 如果将来改 `gradeBase`,要不要给用户一句说明?** 我建议要。
4. **真实备份从哪来?** 需要用户导出几份,或者等线上跑一段时间攒数据。

---

## 7. 复现

```bash
export PATH=$HOME/.local/node/bin:$PATH
git worktree add ../sendit-dq chore/data-quality
cd ../sendit-dq && ln -s ../sendit/node_modules node_modules
node docs/tools/score-calibrate.mjs <备份.json>     # 有数据时
npx vitest run src/lib/score.test.ts                # 49 条,含硬性质 P
```
