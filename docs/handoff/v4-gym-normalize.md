# R4 · 岩馆名归一 — 交接

**任务书**:`docs/briefs/R4-gym-normalize.md`(`v2-dev` `07bfa6d`)
**执行**:`sendit-6b`
**分支**:`fix/gym-normalize`,基于 `origin/v2-dev` @ `07bfa6d`
**合并**:找主控 `sendit-de`

---

## 1. 做了什么

| 文件 | 改动 |
|---|---|
| `src/lib/gym.ts` | **新增**。`normalizeGymName()` 归一函数 + `groupGymNames()` 分组取显示名 |
| `src/lib/gym.test.ts` | **新增**。22 条用例 |
| `src/lib/insights.ts` | `gymFeelStats` 按归一后的名字分组;显示名取组内出现最多的原始写法 |
| `src/pages/Log/index.tsx` | 「最近去过的岩馆」chips 按归一结果去重(只动了 chips 那段) |

**没动**:`src/types.ts`、`src/store/`、备份格式、`score.ts`、其它页面。历史数据一个字节没改。

---

## 2. 归一规则(保守)

按顺序:

1. 全角转半角、连续空白压成一个空格、`trim`;
2. 拉丁字母统一小写(中文不动);
3. 去掉首尾的 `·` `-` 空格;
4. 去掉常见后缀:`climbing gym`、`bouldering`、`climbing`、`攀岩馆`、`岩馆`、`攀岩`
   —— **仅当去掉后剩余长度 ≥2**,否则保留原名。

**不做**模糊匹配、拼音、编辑距离。

### 为什么每条规则都是保守的

| 规则 | 保守在哪 |
|---|---|
| 只去**结尾**的后缀 | 「岩时攀岩馆 A 店」不会被削成「岩时」,分店仍分得开 |
| 剩余长度必须 ≥2 | 「攀岩馆」这种名字不会被清成空串 |
| 后缀表长的在前 | `climbing gym` 先匹配,不会被 `climbing` 吃掉一半 |
| 只做确定性字符串变换 | 没有相似度阈值,不存在「差一点就合并」的灰区 |
| 显示名用原始写法 | 用户看到的是自己写的名字,不是机器改过的 |

**已知会漏合并**(可接受,符合「宁可漏」):「岩时(朝阳店)」和「岩时朝阳店」不会合并;
「岩时攀岩馆」和「岩时攀岩」会合并(都归到「岩时」),这是后缀表覆盖到的正常情况。

---

## 3. 门禁

```
tsc --noEmit        0 错误
vitest run          18 文件 / 379 用例全过(基线 17 / 357,新增 1 文件 22 用例)
vite build          主包 489.61 kB(gzip 158.67),无 chunk 警告
```

主包从 488.62 → 489.61 kB(+0.99),仍 < 500 kB。

---

## 4. 验收 6 条的证据

### ① 「岩时」3 次 + 「岩时攀岩馆」2 次 → 一行,显示名「岩时」,5 条

单测:`gymFeelStats` 返回 1 行,`{ gym: '岩时', soft: 2, fair: 2, hard: 1, labeled: 5 }`。

浏览器实测(`/insights` 页 GYM FEEL 区块):

```
GYM FEEL
岩馆体感
1 家
岩时
已标 5 条
再记 5 条就能看出这家馆的倾向。现在 5 条,样本太少,说什么都是猜。
```

### ② 反向:「岩时 A 店」和「岩时 B 店」必须仍是两行

单测:归一结果分别是 `岩时 a 店` / `岩时 b 店`,不相等;`gymFeelStats` 返回 2 行。
浏览器实测:记录页 chips 是 `["岩时 B 店", "岩时 A 店"]`,两个。

### ③ 「攀岩馆」不会变成空串

单测:`normalizeGymName('攀岩馆') === '攀岩馆'`(去掉后缀剩空串 → 不满足 ≥2 → 保留原名)。
浏览器实测:chip 是 `["攀岩馆"]`。

### ④ 记录页 chips 只出现一个「岩时」

浏览器实测:`["岩时"]`;点 chip 填入的也是「岩时」。

### ⑤ 全角/大小写:`ＲＯＣＫ　ＧＹＭ` 与 `rock gym` 合并

单测:两者归一都是 `rock gym`。
浏览器实测:chips 只有 1 个。

### ⑥ 控制台 0 error、375×812 无横向溢出

浏览器实测:`/`、`/log`、`/insights`、`/history` 四页溢出均为 0px;控制台 `[]`。

---

## 5. 一个实现细节:未命名岩馆不参与归一

没填岩馆的 session 归到 `UNNAMED_GYM`(「未命名岩馆」),**不送进 `normalizeGymName`**。
否则「未命名岩馆」会被去掉「岩馆」后缀变成「未命名」,和一家真叫「未命名」的馆撞在一起。

---

## 6. 没做 / 留给后面

- **换线日历的 `RouteSet.gym` 没归一**。任务书没提,我按「不动」处理 —— 只改了 `gymFeelStats`
  和记录页 chips。如果换线日历也要认同一家馆,是另一条活。
- **输入时不改写**。用户想写全称就写全称,归一只在读的时候生效(任务书 §C 的要求)。
- **没有 UI 提示「已把 X 和 Y 合并」**。任务书没要求;如果用户看到数字变了想追问,可以后面补。

---

## 7. 复现

```bash
export PATH=$HOME/.local/node/bin:$PATH
git worktree add ../sendit-gym fix/gym-normalize
cd ../sendit-gym && ln -s ../sendit/node_modules node_modules
npx tsc --noEmit && npx vitest run && npx vite build
```
