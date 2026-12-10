# V5 · 设计收敛重构(暗色精修 + 信息架构整理)

**状态**:**用户 2026-12-10 01:26 拍板执行(方案 B)**。2026-12-09 用户说「按你的想法出一版任务书交给主控分发」,由 `sendit-v4-split` 会话起草。
**收件人**:主控 `8f09cf68` (`sendit-8f`,以 `MASTER-HANDOFF.md` §5 为准)。主控负责派单、验收、合并,**本任务书不授权任何人推 `main`**。
**基线**:`v2-dev` = `30d854b`(起草时为 `162a93c`,之后合入了数据质量方案与主控交接;V5-0 开工时重测并改写本行);`npm test` 18 个文件 379 条用例;主包 471.9 kB。

---

## 0. 为什么要再改一次(诊断)

V4 定下了色板和五个页面的方向,但设计**规范本身没收拢**,每个窗口按自己读到的那份文档去做:

1. **三代设计语言并存**。V1 是贴纸、撕纸、胶带、涂鸦;V3 加了 graphite/bone;V4 走克制路线。可是 `QUALITY.md` §2 至今还写着「每一屏都要有记忆点:贴纸 / 涂鸦 / 撕纸边」,和 V4「一页一个主焦点、减少视觉噪音」**正面冲突**。
2. **token 按颜色命名,没有语义层**。`--c-neon` 同时承担主按钮、完攀、导航高亮、图表高亮四种角色,改一处牵动全身。`tokens.css` 之外还有约 **210 处**手写 `rgba()`/hex。
3. **另有一版浅色 V5 已做完,但不采纳**:主控在 `feat/redesign-v5` 分支上提交了 `46d3c41`(「V5 Chalk & Basalt」,浅色画布 + 柔和投影 + 悬浮底栏,50 个文件)。**2026-12-10 01:26 用户拍板选本任务书的暗色收敛方案**,`46d3c41` 只存档、不合并。它是完整可用的作品,V5-0 可以参考其中的组件拆法和命名,但色板和层级以本任务书为准。
4. **页面层面的问题**(375×812 截图实看):
   - 首页:品牌重复出现(kicker「SEND IT.」+ 巨型标题「SEND IT.」);空状态下半屏全空;齿轮和「我的 → 数据备份」两处都能进设置。
   - 记录中:底栏仍然常驻,吃掉约 120px;撤销条压在录入面板上沿;录入区一屏挤了 5 行控件(难度 / 结果 / 次数 / 记上去 / 更多)。
   - 历史、数据的空状态都是「虚线框 + 两个按钮」,没有主焦点。
   - 「我的」是一列同质的灰卡,「接下来」4 个占位占了半屏。
   - 设置页还留着 V4 没收掉的橙色印章和撕纸边。

## 1. 方向(一句话)

**不换皮,做收敛。** 保留 V4 已批准的暗色 + 荧光绿色板,建立「一套语义 token + 一套组件 + 一条装饰规则」:**日常页克制,高光时刻放开。**

不需要重新问用户的(`MASTER-HANDOFF.md` §3 已拍板):色板 `#111111 / #F1EFDF / #B5F51A`;底栏 5 项「首页 · 历史 · +记录 · 数据 · 我的」;长按复制保持删除;云同步不做。

---

## 2. V5 设计规范(V5-0 定稿后冻结)

### 2.1 语义 token

在 `tokens.css` 新增语义层。原有 `--c-*` 保留为**原始色板**,但**页面和组件的 CSS 只许引用语义层**。

| token | 值 | 用途 |
|---|---|---|
| `--surface-0` | `var(--c-black)` #111111 | 页面底 |
| `--surface-1` | `var(--c-graphite)` #1D1D1B | 普通卡片、列表行 |
| `--surface-2` | #262624 | Sheet、弹层、按下态 |
| `--surface-sunken` | #0B0B0B | 输入槽、分段控件底 |
| `--surface-paper` | `var(--c-paper)` | **每屏唯一的焦点卡** |
| `--text-1` | `var(--c-paper)` | 深底主文字 |
| `--text-2` | `var(--c-mute-on-dark)` | 深底次级文字(6.13:1) |
| `--text-on-paper-1` | `var(--c-black)` | 纸白底主文字 |
| `--text-on-paper-2` | `var(--c-mute-on-light)` | 纸白底次级文字(5.76:1) |
| `--accent` / `--on-accent` | neon / #111 | 主按钮、底栏激活 |
| `--send` | neon | 完攀语义 |
| `--flash` | `var(--c-orange)` | FLASH、进行中 |
| `--flash-on-paper` | `var(--c-orange-dark)` | 浅底上的橙字 |
| `--project` | `var(--c-grey)` | 未完成语义 |
| `--data` | `var(--c-blue)` | 图表数据、冷对比 |
| `--danger` | `var(--c-orange)` | 危险操作(深底) |
| `--line` | #2E2E2B | 1px 分隔线、卡片描边 |
| `--line-strong` | #4A4843 | 输入框、未选中 chip 描边 |
| `--shadow-press` | `4px 4px 0 #000` | **只给**主按钮和焦点卡 |
| `--r-card` / `--r-sheet` / `--r-pill` | 12px / 20px / 999px | |
| `--dur-fast` / `--dur` / `--ease` | 150ms / 240ms / `cubic-bezier(.2,.8,.2,1)` | 动效 |

字号阶梯沿用 V4(`--fs-page` 到 `--fs-label`),间距沿用 `--sp-1` 到 `--sp-6`,不再新增档位。
具体 hex 允许 V5-0 微调,但改了要过对比度(小字 ≥4.5:1),并在交接里写清理由。

### 2.2 字体规则

| 字体 | 只用于 |
|---|---|
| Anton | 数字、英文大标题 |
| ZCOOL 黄油体 | 中文页面标题、模块标题。**只能 `font-weight: 400`** |
| Space Mono | kicker、日期、标签。每页最多 1 个 kicker |
| Noto Sans SC | 正文、按钮文字、列表 |
| Permanent Marker | **只用在高光时刻**(见 2.4) |

### 2.3 表面层级(就这三种,不许发明第四种)

1. **普通卡** `--surface-1`:1px `--line` 描边,圆角 12,**无阴影**。
2. **焦点卡** `--surface-paper`:3px 黑描边 + `--shadow-press`。**每屏最多 1 张**,放这一屏最重要的信息。
3. **Sheet** `--surface-2`:顶部圆角 20,内容区限高并可滚动(`QUALITY.md` §4 原条款保留)。

颜色配额:荧光绿每屏 ≤10%(`visual-verify.py` 现有判据继续用);同屏最多「荧光绿 + 1 种语义色」。

### 2.4 装饰规则(取代 `QUALITY.md` §2 第 1 条和第 4 条)

- **日常页**(首页、历史、日历、详情、数据、分析、徽章列表、相册、我的、设置、404):**不用** Sticker / Tape / TornEdge / Scribble / 手写体。这类页面的记忆点是**一个大数字或一个主按钮**。全局噪点纹理保留。
- **高光时刻**(完攀/FLASH 反馈、徽章解锁、记录结束小结、月报故事卡、海报):贴纸、手写体、撕纸边、旋转角度**全部放开**。品牌个性集中在这几处表达。
- 从没被引用过的 `Scribble`、`Marquee`:V5-0 决定删掉,还是只留在 `/dev/ui`。

### 2.5 组件清单(V5-0 交付;Phase 1 页面只许用这些拼)

`PageHeader`(可选 kicker + 标题 + 一行副标题 + 右侧图标按钮)· `SectionHeader`(标题 + 可选右侧动作)· `Card`(`raised` | `paper`)· `ListRow`(≥56px,左标题/副标题,右侧值或箭头)· `StatTile`(大数字 + 标签,可选语义色)· `EmptyState`(标题 + 一句话 + **一个**主按钮 + 可选文字链)· `Button`(primary / secondary / ghost / danger;lg 56 / md 44)· `Chip` · `SegmentedControl`(统一现在的 `TabBar` 和 `SubNav`)· `Sheet` · `Toast` · `Disclosure`(折叠模块)。

所有组件都要上 `/dev/ui`,做到能直接当设计稿用。

### 2.6 文案

语气不变(年轻、自嘲、不油腻)。页面副标题 ≤16 字;空状态 = 一句话 + 一个动作。

---

## 3. 信息架构调整

**路由一条都不改。** 书签、`w2-selfcheck.py`、Pages 的 `404.html` 回退都依赖现有路由。这一轮只调整入口和页面布局。

| 位置 | 现在 | V5 |
|---|---|---|
| 首页 | 品牌出现两次;本月卡;齿轮 | 顶部一行小号「SEND IT.」+ 问候。下面三块:① **今天**:主按钮「开始攀岩」;进行中时变成「继续记录 · 已记 N 条」② **本月**:焦点卡,放次数 / 完攀 / 最高难度 +「月报 →」③ **上次**:普通卡,放日期 · 岩馆 · 条数,点进详情。**去掉齿轮** |
| 记录中 `/log` | 底栏常驻 | **专注模式**:隐藏底栏;顶栏「← 收起 · 岩馆 · 结束」。录入面板分三行:难度横滑 → 结果三选一 → 次数步进器和「记上去」并排。撤销条浮在面板上方,不挡最后一条线路。收起后底栏中键显示「记录中」(保留现有行为) |
| 历史 | 列表 + 筛选 | 时间轴卡:日期(Anton 大号)+ 岩馆为主;条数 · 完攀 · 最高难度为辅。「记录 / 日历」切换保留。**没有数据时隐藏筛选 chips** |
| 数据 | V4 三层 | 三层保留:核心数字 4 格 `StatTile` → 难度分布 → 趋势;长期成长和热力日历默认折叠(`Disclosure`) |
| 我的 | 一列灰卡 + 半屏占位 | 顶部焦点卡:总次数 / 最高完攀 / 徽章 x/14,外加一行备份状态。列表:徽章、视频相册、分析报告;「数据」分组:备份与恢复、**设置(唯一入口)**。「搭子 · 社区 · 岩馆 · 云同步」合并成**一行**「即将上线」 |
| 设置 | 橙色印章 + 撕纸边 | 只留「数据」和「关于」两块,去掉装饰 |
| 空状态 | 每页一个样 | 全站统一用 `EmptyState`;首页保留「先看看演示数据」 |

> 默认按上表执行。其中**专注模式**和**去掉首页齿轮**两条改了用户可感知的交互,主控派单前跟用户提一句即可,不用等用户回复再开 V5-0。

---

## 4. 任务拆分

```
V5-0 基础(串行,1 个窗口) ──合入 v2-dev──┬─ V5-A 首页 / 我的 / 设置
                                           ├─ V5-B 记录流 / 历史
                                           ├─ V5-C 数据 / 分析 / 徽章 / 相册
                                           └─ V5-D 高光时刻
                                                      └─ V5-V 复验 → 主控合并发布
```

| 编号 | 内容 | 分支 | 建议窗口 | 依赖 |
|---|---|---|---|---|
| V5-0 | 处置 WIP、语义 token、组件、`/dev/ui`、AppShell/BottomNav(含专注模式开关)、改写 `QUALITY.md`、token lint 脚本 | `feat/v5-foundation` | `sendit-6e`(视觉/V4) | 无 |
| V5-A | 首页、我的、设置、404 | `feat/v5-home-me` | 待命窗口 | V5-0 |
| V5-B | 记录页(专注模式)、会话详情、历史、日历 | `feat/v5-log-history` | 熟悉 R3-B 记录流的窗口 | V5-0 |
| V5-C | 数据、分析、徽章列表、视频相册 | `feat/v5-data` | 待命窗口 | V5-0 |
| V5-D | 完攀/FLASH 反馈、徽章解锁、结束小结、月报、海报 | `feat/v5-moments` | 待命窗口 | V5-0;和 B 约定好 `EndSummary`/`Feedback` 归谁 |
| V5-V | 把 `visual-verify.py` 改成 V5 判据,逐分支复验 | `chore/v5-verify` | `sendit-6b` | V5-0 |

每个分支都从**合入 V5-0 之后的** `origin/v2-dev` 拉出来,用自己的 worktree(`ln -s ../sendit/node_modules`)。派工后**等对方回「收到,开始」**(§5 名册里的老坑)。

### 4.1 各任务允许改的目录(互不重叠)

| 任务 | 允许改 |
|---|---|
| V5-0 | `src/styles/`、`src/ui/`、`src/layout/`、`docs/QUALITY.md`、`docs/CONTRACTS.md` §7、`docs/tools/`(新增 lint)、`docs/handoff/v5-0.md` |
| V5-A | `src/pages/Home/`、`src/pages/Me/`、`src/pages/Settings/`、`src/pages/NotFound/` |
| V5-B | `src/pages/Log/`、`src/pages/SessionDetail/`、`src/pages/History/`、`src/pages/Calendar/`、`src/features/log/`(**`Feedback`、`EndSummary` 除外**)、`src/features/routes/` |
| V5-C | `src/pages/Stats/`、`src/pages/Insights/`、`src/pages/Badges/`、`src/pages/Videos/`、`src/features/charts/`、`src/features/insights/`、`src/features/video/`、`src/features/badges/BadgeIcon.tsx` |
| V5-D | `src/pages/Report/`、`src/features/report/`、`src/features/poster/`、`src/features/badges/BadgeUnlock.*`、`src/features/log/Feedback.*`、`src/features/log/EndSummary.*` |

**所有人都不许改**:`src/types.ts`、`src/store/`、`src/lib/`(纯逻辑)、`src/routes.tsx`、备份格式。
发现组件缺口:写进自己的交接文档并告诉主控,由主控决定是否回给 V5-0 补。**不要在页面目录里自己造一个同类组件。**

### 4.2 V5-0 的具体交付

1. **存档浅色版**(已完成):`feat/redesign-v5`(`46d3c41`)已由主控推到 `origin/archive/v5-light`,**不合并**。`sendit-v4-split` 是主控的挂载工作区,不要删,也不要重置。`feat/v5-foundation` 从 `origin/v2-dev` 拉,**不要**从 `46d3c41` 拉。
2. 按 §2.1 补语义 token,并在 `tokens.css` 文件头写上「V5 起页面只许引用语义层」。
3. 按 §2.5 交付组件,`TabBar`/`SubNav` 合并成 `SegmentedControl`。旧组件改成内部调用新实现,保证 Phase 1 开工前现有页面不坏。
4. AppShell 提供专注模式开关(例如 `useImmersive()` 或路由 `handle`,具体做法自己选),B 拿来隐藏底栏。
5. 改写 `QUALITY.md`:§2 第 1、4 条换成本任务书 §2.4;再新增「只许用语义 token」和「ZCOOL 只能 400」两条。
6. 写 `docs/tools/token-lint.mjs`:扫描指定目录下 CSS 里的 hex/`rgba()`(`tokens.css` 除外)、ZCOOL 的非 400 字重、对旧 `--c-*` 的直接引用。参数传目录,退出码非 0 表示不通过。**要能失败**:在交接里附上故意写坏后它报红的输出。
7. `/dev/ui` 重做成 V5 规范手册。

### 4.3 Phase 1 每个任务共同要做的

- 自己目录里的 CSS **全部换成语义 token**,token lint 对自己目录输出 0。
- 按 §3 改布局,按 §2.4 去掉或保留装饰。
- 每页三种数据状态(演示 / 空 / 极端:V12、1 条、100+ 条)× 两个视口(375×812、390×844)各截一张;有 Sheet 的再截一张 375×667。
- 交接文档 `docs/handoff/v5-X.md`,格式按 `QUALITY.md` §6。

**额外门槛**:

- **B**:连续记 10 条线,截逐步序列图,证明每条 ≤3 次点击;专注模式下进出、刷新后进行中的 Session 不丢;`docs/handoff/w2-selfcheck.py` 84 条断言全过(选择器要改的话,只改选择器,**不许删断言**)。
- **C**:折叠的模块展开和收起都不跳动;长期成长默认折叠后,首屏不出现空白洞。
- **D**:高光时刻的表现力**不许比现在弱**;做前后对比截图;`prefers-reduced-motion` 下完整可用。
- **A**:首页演示数据和空数据两张截图,一眼能看出「今天 / 本月 / 上次」三块。

---

## 5. 门禁(每个分支都要过,主控会亲自重跑)

1. `npx tsc --noEmit` 0 错误。
2. `npm test` 全绿,**用例数 ≥ 379**(只许增加)。
3. `npm run build` 无 warning,**主包 ≤ 480 kB**(现在 471.9);V5-0 最多 +5 kB。
4. `token-lint` 对本任务目录输出 0(V5-0 之后生效)。
5. `visual-verify.py`(V5-V 改过的版本)PASS。
6. 控制台 0 error / 0 warning;375 宽无横向溢出;触摸目标 ≥44px。
7. 截图证据附在交接文档里。**没截图 = 没自测 = 整体打回**。

## 6. 主控验收清单

- [ ] V5-0 合入后,在**还没有任何 Phase 1 改动**的情况下,全站逐页截图:不能比 V4 更差,也不能出现未定义 token(浏览器 computed style 抽查)。
- [ ] 每屏数一数:焦点卡 ≤1 张,荧光绿 ≤10%,日常页没有贴纸/撕纸/手写体。
- [ ] 首页:「SEND IT.」只出现一次;没有齿轮;设置能从「我的」进去。
- [ ] 记录页:进入后底栏消失,「收起」后底栏回来,中键显示「记录中」;10 条线的点击数符合要求。
- [ ] 「我的」:占位只剩一行。
- [ ] 高光时刻:和 V4 截图并排对比,不能更弱。
- [ ] 全部合入 `v2-dev` 后跑一次 `w2-selfcheck.py`、`gym-accept.py`、`visual-verify.py`,再按用户「看着没问题就发」的策略决定是否上线。**发版后 `curl` 线上 bundle 核对 V5 标记**(纪律第 3 条)。

## 7. 本轮不做

云同步、AI 分析、搭子/社区的真实功能、新功能、数据模型或路由改动、换色板、字体子集化(可以单独派)、浅色模式(`46d3c41` 已存档,用户以后想要再单独评估)。
