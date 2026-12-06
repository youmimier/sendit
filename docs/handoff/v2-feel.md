# T5 · 体感难度 —— 契约增补(等主控确认后再接 UI)

> 本文件先于代码提交,只为了把「冻结类型怎么改」讲清楚。
> **窗口没有改 `types.ts` / `store/index.ts` / `score.ts`,一行都没动。**
> 等主控按 §3 改完契约和 store,我再接 §4 的 UI。

## 1. 字段定义

```ts
/** 我对这条线的体感:比标注难度软 / 相当 / 硬 */
export type ClimbFeel = 'soft' | 'fair' | 'hard';

export interface Climb {
  // …原有字段不变…
  /** T5 增补。可选:**没有这个字段 = 没标**,不是 'fair' */
  feel?: ClimbFeel;
}
```

**语义要说死,否则数据会脏:**

- `feel` 描述的是**「这条线的实际难度 vs 岩馆标的那一级」**,不是「我爬得累不累」,也不是「我喜不喜欢这条线」。
- `soft` = 觉得比标的级**软**(V5 的线标成 V5,但感觉像 V4)
- `fair` = 觉得**和标的级相当**
- `hard` = 觉得比标的级**硬**(V5 的线感觉像 V6)
- **`feel` 不改 `grade`。** 用户标了 `hard`,线还是 V5,评分按 V5 算。这条必须写进 UI 提示,不然会有人以为这是改难度的入口。

**为什么用三档而不是五档:** 五档会逼用户做没有意义的区分,而我们要的是**能按岩馆聚合出「偏软/相当/偏硬」的趋势**。三档已经够算占比,而且标注成本低到一个弹层里点一下就走。

**为什么没有 `'unrated'` 这个值:** 「没标」就是**字段不存在**。用一个显式枚举值表示「没标」会让「老数据没有这个字段」和「用户主动清空」变成两种状态,聚合时要多写一层判断。现在两者都是 `undefined`,天然一致。

## 2. 非法值处理

**策略:静默丢弃,不猜、不默认、不报错。**

- `feel` 是 `'soft' | 'fair' | 'hard'` 之外的任何值(拼错的 `'Soft'`、`'medium'`、空串、`null`、数字、对象)→ **删掉这个字段**,该条线路其余数据照常保留。
- 不做大小写归一(`'Soft'` 不当成 `'soft'`):枚举只有三个值,写错就是写错,猜错了比丢掉更糟。
- 不做兜底默认(`'fair'`):默认成 `fair` 会污染「偏软/偏硬」的统计,等于凭空造了一条样本。

**建议的判定函数**(放 `store/index.ts`,和 `normalizeClimb` 同级):

```ts
const FEEL_VALUES = ['soft', 'fair', 'hard'] as const;
export type ClimbFeel = (typeof FEEL_VALUES)[number];

export function isClimbFeel(v: unknown): v is ClimbFeel {
  return typeof v === 'string' && (FEEL_VALUES as readonly string[]).includes(v);
}
```

## 3. 需要主控改的地方(三处)

### 3.1 `types.ts` —— 加类型与可选字段

```ts
export type ClimbFeel = 'soft' | 'fair' | 'hard';

export interface Climb {
  // …
  /** T5:体感难度。没有 = 没标 */
  feel?: ClimbFeel;
}
```

### 3.2 `store/index.ts` —— `normalizeClimb` 里清洗

`normalizeClimb` 是**所有写入路径的唯一闸门**(`addClimb` L161、`updateClimb` L179、`importJSON` L201 都过它),所以只要改这一处,五个入口全覆盖:新增、编辑、导入、演示数据、粘贴。

```ts
export function normalizeClimb<T extends { result: ClimbResult; attempts: number; feel?: unknown }>(c: T): T {
  let attempts = Math.max(1, Math.floor(c.attempts || 1));
  let result = c.result;
  if (result === 'flash') attempts = 1;
  else if (result === 'send') {
    if (attempts <= 1) { result = 'flash'; attempts = 1; }
  }

  const next = { ...c, result, attempts } as Record<string, unknown>;
  // 非法值直接删键:既清掉脏数据,也让「用户取消标注」能生效(传 feel: undefined 即可)
  if (isClimbFeel(c.feel)) next.feel = c.feel;
  else delete next.feel;

  return next as T;
}
```

**`delete` 而不是赋 `undefined`** 的原因:`'feel' in climb` 会保持为 false,导出的 JSON 里也不会出现空键。`JSON.stringify` 本来就会省掉 `undefined`,但对内存里的对象做一次 `in` 判断时差异是真实的。

**`updateClimb` 的清除语义**由此免费获得:用户把体感改回「未标注」时,UI 传 `feel: undefined`,走同一行 `delete`,不需要额外的 `clearFeel()` API。

### 3.3 `importJSON` —— 旧备份兼容(**这一条最重要**)

现状已经是对的,**不需要改代码,但需要主控确认我没有看漏**:

- `isValidSession`(L99)只看 `id` / `date` / `startedAt` / `climbs` 是不是数组,**不看 climbs 里的字段** → 老备份不会因为缺 `feel` 被拒。
- `importJSON`(L200-201)把每条 climb 过一遍 `normalizeClimb` → **老备份的线路原样保留,只是没有 `feel`**;带非法 `feel` 的线路会被清掉这个字段,其余不动。
- **v1 备份**(没有 `routeSets` 那一套)本来就按「视为空」处理,`feel` 一样不受影响。

**导出侧**:`exportJSON` 已经有 `version: 2`,`feel` 是可选的增补字段,**建议不升 version** —— 和 V2 的 `routeId` 同一先例(只增不改,旧读取方忽略未知字段即可)。如果主控倾向于升到 3,我这边汇总函数不受影响。

**反向兼容(新备份 → 旧版本 App)**:旧版本读到 `feel` 会带着但不用,再导出时 `JSON.stringify` 会原样保留 —— 不会丢数据。**但旧版本的 `normalizeClimb` 不认识 `feel`,也不会删它**,所以脏值会被旧版本原样搬运;等回到新版本导入时才清除。可以接受,记在这里。

## 4. UI(等 §3 落地后再做)

### 4.1 录入:`src/features/log/ClimbEditor.tsx`

- 在「结果与尝试次数」之后、`fields` 之前,加一组三选一「体感」:**偏软 / 相当 / 偏硬**,再点一次取消(回到未标注)。
- `draftFromClimb`(在 `src/features/log/logic.ts`)**不改**,体感用 `ClimbEditor` 内部 `useState` 承载,`save()` 时带上 `feel: feel ?? undefined`。
- **记录页三步主路径不动**,`ClimbComposer` 一行不碰 —— 体感只在「编辑已有线路」的弹层里。
- 控件复用 `src/ui/` 现有形态(和 `SegmentedResult` 同款观感),触摸目标 ≥ 44px。

### 4.2 展示:`/insights` 增加一块「岩馆体感」

放 `/insights` 而不是 `/stats`:它是解释性的、跟「评分该怎么看」相关的上下文,而且 `/insights` 在我的目录里,不会和别的窗口抢文件。

- 按 `session.gym` 分组(`gym` 为空 → 「未命名岩馆」),统计 `soft` / `fair` / `hard` 的条数。
- **分母只算标了体感的条数**(`soft+fair+hard`),没标的单独显示「另有 N 条未标注」。
- **样本 < 10 条:不下结论**,只显示「再记 N 条就能看出这家馆的倾向」。
- 文案只陈述事实:**「这家馆你标了 12 条,其中 7 条觉得比标的级软」**,不说「所以这家馆偏软、你的分数虚高」—— 因果判断要等评分公式校准过再说。

汇总函数放 `src/lib/insights.ts`:

```ts
export interface GymFeelStat {
  gym: string;
  soft: number; fair: number; hard: number;
  /** 标了体感的条数 = 分母 */
  labeled: number;
  unlabeled: number;
  /** labeled >= FEEL_MIN_SAMPLE 才有结论 */
  conclusive: boolean;
}
export function gymFeelStats(sessions: Session[]): GymFeelStat[]
```

单测覆盖:空数据、全无体感、9 条 vs 10 条边界、同馆多次、`gym` 为空、非法 `feel` 值被忽略。

## 5. 明确不做

- **不给岩馆算「软硬系数」**,不让 `feel` 进入 `score.ts`。`score.ts` 一行不改。
- 不做「根据 feel 推荐改级」这种功能。
- 不碰 `ClimbComposer` 的记录主流程。

## 6. 需要主控回答

1. §3.2 的 `normalizeClimb` 改法你认可吗?特别是用 `delete` 处理非法值 / 清除。
2. `exportJSON` 的 `version` 保持 **2** 还是要升 **3**?
3. 展示放 `/insights` 可以吗?还是你希望放 `/stats`(那需要 W3 或你来做)。
