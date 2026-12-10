# 视觉回归复验:V6 / V5 / V4 判据与工具

> 配套脚本:`docs/tools/visual-verify.py`。这个文档定义**什么叫改到位了**,脚本负责把它算出来。
> 写这个的目的是:**实施者不能给自己验收**。谁改的页面或样式都行,但要过这一关。
>
> **2026-12-10 升级(V5-V)**:新增 V5 方案 B 验收判据(`--profile v5`),并完整保留 V4 兼容判据(`--profile v4`)。
>
> **2026-12-10 升级(V6)**:V6 把主色从荧光绿 `#B5F51A` 换成**香蕉金 `#FFD200`**,
> 新增 `--profile v6` 并**设为默认**。旧判据量的是绿色,在 V6 上全页 0.00% —— 而 V5 判据是
> 上界型(≤10%),所以会**全 PASS**。这是典型的假通过:主色整个换掉,判据却全绿。
> V6 的实测数据与阈值理由见 `docs/handoff/v6-verify.md`。

## 1. 一条命令

```bash
export PATH=$HOME/.local/node/bin:$PATH

# 默认运行 V5 方案 B 判据(单版本或对比多版本;判据对最后一个 --ref 生效)
python3 docs/tools/visual-verify.py --ref v2dev=origin/v2-dev --port-base 5225

# 显式指定 V5 判据 + 对比基线与开发分支
python3 docs/tools/visual-verify.py \
    --profile v5 \
    --ref base=origin/v2-dev \
    --ref v5a=feat/v5-a \
    --lint-dir src/pages/Home \
    --lint-dir src/pages/Me \
    --lint-dir src/pages/Settings \
    --port-base 5225

# 切回 V4 兼容判据(对未完成 V5 改造的基线分支回归核查)
python3 docs/tools/visual-verify.py \
    --profile v4 \
    --ref current=origin/v2-dev \
    --port-base 5225
```

### 常用参数

| 参数 | 默认值 | 说明 |
|---|---|---|
| `--profile {v5,v4}` | `v5` | `v5` 启用 V5 方案 B 全部验收判据;`v4` 保留 2026-12-08 V4 兼容判据 |
| `--ref LABEL=REF` | `before=d2eccda`, `current=origin/v2-dev` | 可重复,任意 git ref(分支/tag/commit) |
| `--target LABEL` | 最后一个 `--ref` | 只对指定 label 评 PASS/FAIL |
| `--lint-dir DIR` | 无 | 可重复;在判据中额外强制要求指定目录 `token-lint` 违规数为 0 |
| `--port-base PORT` | `5300` | `vite preview` 起始端口(`--strictPort` 独占,不抢端口) |
| `--out DIR` | `/tmp/visual-verify` | 截图、联系图 `contact-sheet.png` 与明细 `summary.json` 输出目录 |
| `--keep` / `--skip-build` | 关闭 | 保留导出源码或复用已有 `dist` 加速复测 |

输出:每页荧光绿整屏/内容区占比、荧光块数、最大块占屏比、axe 对比度违规、`<44px` 交互元素数、每屏焦点卡数、禁用装饰数、控制台报错/警告数、日常页 vs 高光页装饰差异、源码装饰密度 + `token-lint` 分目录违规统计、`PASS/FAIL` 逐条明细,以及联系图 `contact-sheet.png` 与 `summary.json`。

**不会碰你的工作区**:每个版本用 `git archive` 导出到 `<out>/refs/`,构建和 preview 都在那里跑,跑完自动删除,`.git/worktrees` 里不会多出任何东西。

---

## 2. V6 验收判据(`--profile v6`,默认)

V6 换了主色:**`--accent` = `--banana` = `#FFD200`(香蕉金)**,不再是荧光绿。
判据结构与 V5 相同,只换三样:主色、目标区间、块门槛。

| 页面 | 内容区强调色目标 | 实测 |
|---|---|---|
| report | 30.0–48.0% | 39.27% |
| stats | 22.0–36.0% | 28.65% |
| session | 16.0–27.0% | 21.18% |
| log_start | 16.0–26.0% | 20.56% |
| badges | 11.0–18.0% | 14.17% |
| me | 9.5–16.0% | 12.45% |
| home | 9.0–15.0% | 11.97% |
| history | 0.0–5.0% | 2.42% |
| log_active | 0.0–3.0% | 0.96% |
| settings | 0.0–2.0% | 0.33% |

**为什么整体上移**:V4 的金色是「小面积强调」,V6 的金色是**大面积英雄面**(战报 39%、数据 29%)。
按旧带宽(6–10%)判,V6 会全线 FAIL。所以是重新实测,不是缩放。

**块门槛**:V6 用 `≥3% 屏面积 + 填充率 ≥10%`(V4/V5 是 `≥2%`,无填充率要求)。
理由见 §4。

---

## 3. V5 方案 B 验收判据(`--profile v5`)

依据 `docs/briefs/V5-redesign.md` §2、§3、§5、§6 与 `docs/handoff/v5-0.md`,面向「暗色精修 + 信息架构收敛」设计目标:

| 检查项 | 要求 | 检测方式与说明 |
|---|---|---|
| **1. 语义 Token 生效** | **26 / 26 非空** | 在 `/` 抽查 `getComputedStyle(document.documentElement)` 全部 26 个 V5 §2.1 语义 token(`--surface-0/1/2/sunken/paper`、`--text-1/2/on-paper-1/2`、`--accent`/`--on-accent`、`--send`、`--flash`/`--flash-on-paper`、`--project`、`--data`、`--danger`、`--line`/`--line-strong`、`--shadow-press`、`--r-card/sheet/pill`、`--dur-fast/dur/ease`) |
| **2. 日常页去装饰** | **8 个日常页均为 0** | 日常页(`home / history / stats / badges / me / settings / session / log_start`)DOM 中不存在可见的 `Sticker`、`Tape`、`TornEdge`、`Scribble` 或手写体(`Permanent Marker`);并单独输出日常页 vs 高光页(`report`)装饰与旋转元素差异 |
| **3. 每屏焦点卡上限** | **日常页每屏 ≤ 1 张** | 检测计算背景色为 `--surface-paper`(`rgb(241, 239, 223)`,容差 ±6)且尺寸达到大块卡片门槛(`w ≥ 140px && h ≥ 64px && area ≥ 12000px²`,嵌套去重)的元素,按 812px 滑动视口统计最大同屏数 `max_per_screen ≤ 1` |
| **4. 首页 V5 规范** | **三项全过** | ① `<main>` 内可见文本「SEND IT.」出现次数 **== 1**;② 不存在设置齿轮或 `/settings` 入口(`aria-label/title` 含「设置」、`href` 含 `/settings` 或 `.gear` 类);③ 主按钮「开始攀岩」完整在 812 视口内 |
| **5. 记录页专注模式** | **进行中底栏隐藏** | 进入进行中 `/log`(`log_active`)后 `nav[aria-label="主导航"]` 不可见/已移除;同时核验 `home` 底栏正常可见(防误删全局底栏)。当底栏隐藏时,荧光绿统计自动改按全屏计算内容区 |
| **6. 荧光绿面积上限** | **日常页 ≤ 10%,统计/高光页 ≤ 11%,荧光块 ≤ 2** | 保留 V4 像素采样口径(`#B5F51A` 邻域);`stats` 与 `report` 保留 11% 上限,其余日常页及记录页内容区 ≤ 10%,每屏荧光块 ≤ 2 |
| **7. 全站硬底线** | **全 0** | axe `color-contrast` 0 违规;交互元素 `<44px` 0 违规(热力日历格子 `data-date` 为已知例外);375 宽横向溢出 0px;控制台 `error` / `warning` / `pageerror` 均为 0(自动过滤 Playwright `service_workers='block'` 框架提示);弹层不超出 375×812 视口 |
| **8. 源码密度 + `token-lint`** | **汇总报告 + 可选目录门禁** | 自动调用 `docs/tools/token-lint.mjs` 扫描导出版本的 `src/`,输出总违规数、按规则(`no-legacy-token`/`no-raw-color`/`no-zcool-bold`)及按目录(`src/ui`、`src/layout`、`src/pages/*`、`src/features/*`)统计;传入 `--lint-dir DIR` 时同时作为 PASS/FAIL 门禁 |

### 2.1 为什么 V5 不再卡 V4 的「首页 ≥56px 大字」和「徽章亮度差 ≥0.15」

- **首页标题**:V5 §3 将首页改为「顶部一行小号 `SEND IT.` + 问候」,去掉了 V4 60px 的巨型 `SEND IT.` h1,改用「今天 / 本月焦点卡 / 上次」三块结构。因此 V5 判据以「`SEND IT.` 仅出现 1 次 + 无设置齿轮 + 开始攀岩在首屏」取代 V4 的 `≥56px`。
- **徽章卡**:V5 要求「每屏焦点卡 ≤ 1 张」,徽章列表不再铺满纸白卡片,解锁/未解锁亮度差不再适用 V4 的纸白 vs 深灰差值;两项 V4 专属指标均保留在 `--profile v4` 与 `summary.json` 中供回溯。

---

## 4. V4 兼容判据(`--profile v4`,2026-12-08 实测基线)

> **V4 换色板后,荧光绿判据整体重定过一次。** 旧带宽(首页 12–18 / 数据 8–11 / 徽章 12–22)是按 `#C6FF00` 量的,换 `#B5F51A` 后全部失效。重定过程与实测数据见 `docs/handoff/visual-verify-v4.md`。

| 项 | 要求 | 依据 / 基线 |
|---|---|---|
| 首页内容区荧光绿 | **6.0–10.0%** | 实测 6.44–7.47% |
| 数据页内容区荧光绿 | **7.0–11.0%** | 实测 8.55% |
| 战报页内容区荧光绿 | **6.5–11.0%** | 实测 8.39% |
| 记录页(开始)内容区荧光绿 | **5.0–9.0%** | 实测 5.82–6.29% |
| 场次详情内容区荧光绿 | **4.5–8.0%** | 实测 5.45–5.76% |
| 记录页(进行中)内容区荧光绿 | **0.3–2.5%** | 实测 0.73% |
| 历史 / 徽章 / 我的 / 设置 内容区荧光绿 | **0–2.0%**(上界型) | 实测均 0.00%,只防「又变回一堵绿墙」 |
| 一屏荧光块 | **≤ 2** | 构图约束,与色值无关;V4 实测最大 2(场次/战报) |
| **首页首屏最大字号** | **≥ 56px**(V4 口径) | 实测 60px(`SEND IT.` h1) |
| **「开始攀岩」按钮** | **完整在 812 视口内** | 主 CTA 不能被挤出首屏 |
| **徽章已解锁卡档位色** | **≥ 2 种**(量图标圆标) | `.cardIcon` 蓝 / 橙,common 透明 |
| **解锁 / 未解锁亮度差** | **≥ 0.15** | 实测 0.82 |
| 交互元素 / 弹层 / 对比度 | **≥ 44px / 不越界 / axe 0 违规** | 全站硬底线 |

---

## 5. 指标怎么算的

- **强调色占比**:截图像素中落在主色邻域(RGB 容差 36 / 30 / 70)的比例,4px 步长采样。
  主色由 profile 决定:**V6 = `#FFD200`(香蕉金)**,V5/V4 = `#B5F51A`(荧光绿)。
  当底部导航可见时,内容区排除底部 `NAV_BAND_CSS = 96` CSS px 导航带;当记录页进入专注模式隐藏底栏时,整屏即内容区。
- **强调色块**:在内容区掩码上膨胀 10 CSS px 合并文字/图标碎片,统计连通域。一个连通域算「一块」需要同时满足:
  - **包围盒 ≥ 屏面积 3%**(V6;V4/V5 是 2%)—— ≈90×90 CSS px,区分「大色块」和「小圆章」;
  - **填充率 ≥ 10%**(真强调色像素 / 包围盒面积)—— 排除空心框。

  加填充率是因为 V6 场次页的「拍一段」**虚线框**包围盒 3.5%、填充率只有 **2.1%**,
  按旧算法会被算成一块色,把「一屏最多 2 块」顶爆。实测所有实心色块填充率都在 25% 以上,
  10% 落在中间,留足余量。
- **日常页装饰探测(`DECOR_JS`)**:
  - `Sticker`:匹配 inline `--sticker-rot` 或 `.sticker` CSS Module 类;
  - `Tape`:匹配 inline `--tape-rot` 或 `.tape` 类;
  - `TornEdge`:匹配固定特征 `svg[viewBox="0 0 100 12"][preserveAspectRatio="none"]`;
  - `Scribble`:匹配 `svg` 上的 `.scribble` 类;
  - 手写体:检查含直接文本节点的可见元素,其 computed `fontFamily` 含 `Permanent Marker`。
- **每屏焦点卡探测(`FOCUS_CARDS_JS`)**:
  - 扫描 `<nav>` / 弹层之外计算背景色匹配 `#F1EFDF`(容差 ±6,alpha ≥ 0.85)的可见块;
  - 仅计宽 ≥ 140px、高 ≥ 64px、面积 ≥ 12000px² 的大块卡片(过滤小 chip / 按钮 / 3 列小徽章),并对嵌套后代去重;
  - 在所有卡片顶部位置滑动 812px 视口窗口(重叠高度 ≥ 32px 计入该屏),取最大值 `max_per_screen`。
- **`token-lint` 汇总**:对 `git archive` 导出的源码目录运行 `node docs/tools/token-lint.mjs src`,通过临时文件接收完整输出(避免 Node `process.exit(1)` 时 >64KB stderr 管道截断),按规则和目录聚合写入报告与 `summary.json`。

---

## 6. 已知例外与已知不精确

### 已知例外(不参与判据)

- **`/stats` 的热力日历格子**:22.6×22.6px,但 `Heatmap.tsx` 有 `maxDistancePx = 28` 的「离手指最近的有记录日」命中,有效点击直径约 56px,记为 `touch_known`,不计入 FAIL。
- **Playwright `service_workers='block'` 框架警告**:脚本为防止 SW 缓存跨 `--ref` 污染主动屏蔽 SW,因此忽略 `Service Worker registration blocked by Playwright` 这一条浏览器框架提示;应用自身的 `console.error` / `console.warn` / `pageerror` 仍严格按 0 容忍判 FAIL。
- **底部导航**:底栏可见时,荧光块统计整条排除。

### 已知不精确(先看这节,再信数字)

**这个脚本是筛子,不是裁判。** 遇到可疑结果先看 `contact-sheet.png`,再核对 DOM。

| # | 不精确之处 | 后果 | 怎么办 |
|---|---|---|---|
| 1 | **`--accent` / `--c-neon` 取色容差(RGB 36/30/70)** | 与独立脚本读数差 0.1–0.5 个百分点 | 只比区间与趋势,不抠小数 |
| 2 | **焦点卡门槛为 `w≥140, h≥64, area≥12000`** | 3 列小纸白卡片(宽 ~108px)不会被算成大块焦点卡 | 结合联系图人眼核对徽章页观感 |
| 3 | **装饰探测依赖组件特征 / 类名 / 字体名** | 若页面用自定义 SVG 伪造撕纸或手绘贴纸且无特征类名,可能漏检 | 仍需配合 `contact-sheet.png` 目视抽查 |
| 4 | **只测 `loadDemo`、375×812 首屏** | 空状态、极端数据、390×844、375×667 Sheet 与真机不覆盖 | Phase 1 仍按 `V5-redesign.md` §4.3 补齐多状态多视口截图 |
| 5 | **axe 看不到伪元素上的文字** | 0 违规 ≠ 绝对无对比度问题 | 数上升必查,0 违规仍看图确认 |
| 6 | **导航带高度写死 96 CSS px** | 底栏改高后内容区需同步调整 | 改底栏高度时同步改 `NAV_BAND_CSS` |
| 7 | **V4 模式下标题改图/徽章改类名会误判** | 仅影响 `--profile v4` 的 `HOME_MIN_MAX_FONT` 与 `BADGE_CARDS_JS` | 看联系图确认;V5 分支请使用 `--profile v5` |
| 8 | **香蕉金家族有多个色值**(`#ffd200` / `#ffe138` / `#f0b900` / 渐变) | 容差会把它们都算进强调色;`#f0b900` 当**文字**用时也会被算进面积 | 有意为之(视觉上是同一色系),影响 <0.5 个百分点 |
| 9 | **「块」要求填充率 ≥10%** | 极细的实心长条(如 2px 分隔线)填充率偏低会被漏掉 | 那种元素本来也不该算「一块色」 |
| 10 | **`--profile` 默认值已改成 v6** | 跑历史对比时不显式指定会得到 V6 判据 | 对比 V4/V5 基线时显式 `--profile v4` / `--profile v5` |

---

## 7. 实测基线记录(2026-12-10,`origin/v2-dev` @ `fe6a708`,已含 V5-0 基础层)

`loadDemo`、375×812、DPR 2:

- **`--profile v4`**:**PASS**(`EXIT=0`),全站对比度 0 违规、`<44px` 0 违规、10 页荧光绿全部落入 V4 区间。
- **`--profile v5`**:**FAIL**(`EXIT=1`),准确检出 V5 Phase 1 尚未改造的全部项:
  - 语义 token `26/26` **PASS**(对比 V5-0 合入前 `88e1f2d` 为 `1/26` 缺失 25 个 **FAIL**);
  - 日常页残留装饰:`settings`(Sticker=1, TornEdge=1)、`session`(Sticker=11)、`log_start`(手写体=1);
  - 每屏焦点卡超标:`home`(2 张/屏)、`history`(8 张/屏,全页 27 张)、`settings`(2 张/屏);
  - 首页 V5 规范:`SEND IT.` 出现 3 次(要求 1)、发现 2 个 `/settings` 入口(顶栏齿轮 + 页脚链接);
  - 记录页专注模式:`log_active` 底栏 `nav[aria-label="主导航"]` 仍可见;
  - `token-lint`:总违规 1053 处(`src/ui=0`, `src/layout=0`, `src/styles=0`, `src/pages=572`, `src/features=481`)。

完整变异测试(红 → 绿)输出见 `docs/handoff/v5-v.md`。

### V6 基线(2026-12-10,`origin/v2-dev` @ `4b9976d`)

- **`--profile v6`**:**FAIL**(`EXIT=1`),但**强调色 10 条 + 块约束全过**。
  剩余 FAIL 都不是本次范围:
  - `tokens` 缺 3 个(V6 把 `--dur` 拆成 `--dur-press/fast/mid/spring`,另两个疑似改名);
  - `home` 「SEND IT.」0 次(V6 品牌改成**香蕉攀岩 / BANANA CLIMB**);
  - `badges` Sticker=14(V6 徽章页就是**贴纸册**,Sticker 是设计母体);
  - **axe 对比度 5 页违规**(真问题):session 13 / badges 7 / stats 3 / log_start 2 / log_active 3。
    最严重是 stats 的 `#f0b900` 金色文字在白底 **1.8:1**;系统性问题是 `#8c8c94` 次要文字 **3.33:1**。
- **触摸目标 0 回退**:12 个路由逐条扫,0 个 <44px。
- 完整实测表、阈值理由、FAIL→PASS 对比见 `docs/handoff/v6-verify.md`。
