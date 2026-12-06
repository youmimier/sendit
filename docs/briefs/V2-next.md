# V2 收尾 · 下一批任务单(主控维护)

**基线**:`v2-dev`(含视频、评分、换线日历三块 + 记录页/详情页接入)。每个窗口从最新 `origin/v2-dev` 拉**新分支**,不要在旧的 `feat/v2-*` 分支上接着改。
**通用规矩**:先读 `docs/QUALITY.md`、`docs/CONTRACTS.md` §10/10.5。只动自己目录;缺 API 写进交接文档。`types.ts`、`store/index.ts`、`routes.tsx`、`BottomNav` 归主控。门禁:`tsc` 干净、`npm run build` 无 warning、`npm test` 全绿。窗口只在自己的分支提交,**不推 `main`**。
**预算**:截图克制,合成联系图看;卡住两轮就写进交接文档并停下来问主控。

## 第一批(互不重叠,可同时开)

### T1 · 视频窗口(`sendit-de`)—— 补掉视频的数据风险
分支:`git fetch origin && git switch -c feat/v2-video-2 origin/v2-dev`。目录:`src/lib/videoStore.ts`、`src/lib/videoMeta.ts`、`src/features/video/`、`src/pages/Videos/`。
1. **孤儿清理加宽限期**(最重要,它是唯一会丢数据的路径):只清「写入超过 N 分钟且没有元数据」的文件,消掉多标签页竞态(另一个标签刚 `putVideo`、还没 `addVideo` 就被误删)。宽限期的写入时间自己在存储层记。
2. **删光所有视频后残留文件**:有了宽限期之后,`videosLoad === 'ok'` 且有效集合为空时也可以清理,去掉「空集合一律不动」的副作用。必须保留 `videosLoad !== 'ok'` 时一律不删,并补测试。
3. **`metaDurable === false` 的自动重试**:页面重新可见或空间释放后重试 `saveVideoMeta`,并给「再试一次」按钮。
4. 选做:封面单独存(不要每次整份元数据带 200 张图重写)。
验收:`videoStore.test.ts` 补宽限期、空集合、读回失败三类用例;用真实 IndexedDB(esbuild 打包)端到端各验一遍;交接文档更新 `docs/handoff/v2-video.md` ⑤。

### T2 · 日历窗口(`sendit-52`)—— 换线录入提效
分支:`git switch -c feat/v2-cal-2 origin/v2-dev`。目录:`src/features/routes/`、`src/pages/Calendar/`。
1. **批量粘贴录线路**:一个入口粘「V4 红 / V5 蓝 / V3 黄」这类文本,解析出线路列表,先预览再确认写入;解析失败的行要指出是哪一行、给出口,不许悄悄丢掉。
2. **墙卡片突出「这批还剩 N 条没上」**(第二个大数字)。
3. 选做:标记拆线时的反馈动效(要遵守 `prefers-reduced-motion`)。
4. 注意:记录页已经接了 `RoutePicker`(见 `src/features/log/ClimbComposer.tsx`),改它的 props 或行为前先看那边怎么用;**不要改 `features/log/`**。
验收:`logic.test.ts` 补解析的边界(空行、全角空格、未知颜色、V 级越界、超长);小屏 375×667 截图确认弹层不超视口。

#### T2 追加单 · 月历未来日期看不清(T3 体检 P1,主控 2026-12-05 派工)
分支:从最新 `origin/v2-dev` 拉**新分支**(不要再用已合并的 `feat/v2-cal-2`)。目录同 T2(`src/pages/Calendar/`)。
- **现象**:`/calendar` 里未来日期的数字对比度只有 **1.83:1** —— `rgba(242,238,227,.42)` 又叠了 `.future{opacity:.5}`,在深底上 15–31 号基本读不出来。axe 在 `/calendar` 抓到 20 格同因。
- **涉及文件**:`src/pages/Calendar/MonthGrid.module.css`(`.num`、`.future`)、`src/pages/Calendar/MonthGrid.tsx`。
- **复现**:`/calendar` → `window.__calSeed('multi')` → reload,看 12/15 之后的日期数字。
- **这一处不等 P2 的 muted 档位、先单独修**(主控已定);但别写成魔法色值,用现有 token,确实缺档位就写进交接文档提需求。
- 验收:375×812 截图里未来日期肉眼可读;axe 在 `/calendar` 的 `color-contrast` 里不再有 `.num` 相关条目;其它日历样式与 `prefers-reduced-motion` 不回退。
- 背景:报告全文见 `docs/handoff/v2-audit.md`(P1)。

#### T2 追加单 · 范围扩大(主控 2026-12-06,token 已落地)
`--c-mute-on-dark`(`#9a968b`)和 `--c-mute-on-light`(`#5e5c57`)已在 `origin/v2-dev` 的 `tokens.css`,**直接用,不要再写 rgba 造灰**。规则见 `docs/QUALITY.md` §4。
上面只写了未来日期一处,但你目录里文字对比度不达标的共 **18 处**,这一单一并改完(行号以最新 `origin/v2-dev` 为准,改之前先 grep 复核):
- `MonthGrid.module.css`:`.num`(深底 alpha .42 → 3.69)和 `.future`(叠 `opacity:.5` → 1.84,**P1**)。未来日期**不要靠把字变淡来表示**:数字用 `--c-mute-on-dark`,去掉 `.future` 上的 `opacity`,改用虚线框或更淡的岩点来区分。
- `Calendar.module.css`:行 354 / 364 / 451(深底 → `--c-mute-on-dark`);392 / 398 / 404(浅底 → `--c-mute-on-light`)。
- `WallCard.module.css`:行 60 / 256(浅底 → `--c-mute-on-light`)。
- `SetSheet.module.css`:行 182 / 189 / 407 / 502(浅底,其中 182、407、502 只有 2.3–2.6:1)。
- `SetFormSheet.module.css`:行 19 / 43(浅底,43 只有 2.29:1)。
- `src/features/routes/RoutePicker.module.css`:行 14 / 100 / 145(浅底,145 只有 3.06:1)。
替换规则:深底上的次级文字 → `--c-mute-on-dark`;纸白/白底上的次级文字 → `--c-mute-on-light`。alpha 很低(< .3)的多半是装饰或禁用态,逐处判断,不一刀切;禁用态可以保留低对比,但要在交接文档里写明是哪几处、为什么。
**不要改**:`tokens.css`、`QUALITY.md`、`features/log/`、其它页面的样式(那是 T4 的范围)。
验收:
1. 用 axe-core 对 `/calendar`(`window.__calSeed('multi')`)跑 `color-contrast`,你目录范围内的条目归零;axe 装在仓库外的 `/tmp/audit`,**不要装进仓库**。
2. 375×812 截图,未来日期肉眼可读,且仍能一眼区分「已过 / 今天 / 未来」;截图合成联系图看。
3. `prefers-reduced-motion` 与其它日历样式不回退;`tsc` 干净、build 无警告、测试全绿。
4. 交接文档 `docs/handoff/v2-cal.md` 顶部加一节:改了哪几处、用了哪个 token、哪几处刻意保留低对比及原因。


## 第二批(等第一批合并后再开)

### T3 · 质量体检(评分窗口 `sendit-6b`,只读 + 报告,不改代码)
分支:`git switch -c chore/v2-audit origin/v2-dev`。只许新增 `docs/handoff/v2-audit.md`。
- axe 对比度与可访问性扫描全部 8 个路由(375×812);Lighthouse 移动端(目标性能 ≥85,字体分片是最大变数);
- 控制台警告、横向溢出、触摸目标 <44px 的清单;
- 输出按严重程度排序的问题清单,每条写文件和复现步骤,**由主控决定谁修**。

### T6 · UI 一致性上收(原 T4,推迟;新开窗口,目录 `src/ui/`)
> 编号说明:原来叫 T4,因为「次级文字对比度」更紧迫,新的 T4 指对比度统一(见下)。本条等 T4 合并后再开。
把各页私有的 Sheet / Chip / 按钮样式、重复的颜色表(`features/routes/colors.ts` 与 `features/log/ui.tsx` 各一份)上收到 `src/ui/`。**必须在 T1/T2 合并之后**,否则会和它们抢文件。


### T5 · 体感难度(评分窗口 `sendit-6b`)—— 只记录,不影响评分
分支:`git fetch origin && git switch -c feat/v2-feel origin/v2-dev`。**开工前先 `git ls-remote --heads origin` 确认没有同名分支,开工后回我一句「收到,开始」。**
背景:不同岩馆的 V 级不可比(软馆的 V5 ≠ 硬馆的 V5),评分不跨馆归一化,这是已知偏差。本任务只做「记录」:让用户给每条线标一个自己的体感,把数据攒起来,**不改评分公式、不改 `score.ts` 的任何数值**。
做什么:
1. **数据**:`Climb` 增加可选字段 `feel?: 'soft' | 'fair' | 'hard'`(比定级偏软 / 与定级相当 / 比定级偏硬)。**这是冻结类型的增补,窗口不要自己改 `types.ts` 和 `store/index.ts`**:先在交接文档里写清字段定义、`normalizeClimb`/导入校验该怎么处理(非法值丢弃)、备份 JSON 的兼容(旧备份没有这个字段必须能导入),由主控来改契约和 store,改完通知你再接 UI。
2. **录入**:`ClimbEditor`(编辑一条线的弹层)里加三选一「体感」,可不选;**记录页的三步主路径不许多一步**,不要碰 `ClimbComposer` 的主流程。
3. **展示**:`/stats` 或 `/insights` 增加一个小块:按岩馆汇总「偏软 / 相当 / 偏硬」的占比,**样本少于 10 条的岩馆不下结论,只显示「再记几条」**。
4. 文案只陈述事实,不许说「这家馆偏软所以你的分数虚高」之类的因果判断。
目录:`src/features/log/ClimbEditor.tsx`(只加体感控件)、`src/features/insights/`、`src/pages/Insights/`、`src/lib/insights.ts`(只加汇总函数,**不动评分**)。不改 `score.ts`。
验收:汇总函数补单测(空数据、全无体感、样本 9 条与 10 条的边界、同馆多次);旧数据没有 `feel` 时页面不崩;`tsc` 干净、build 无警告、测试全绿。
**不做**:不做岩馆「偏软/偏硬」的修正系数,不让体感影响评分——等攒够数据、评分公式校准过再决定。

### T4 · 次级文字对比度统一(新开窗口,**不含日历目录**)—— 把 P2 收口
分支:`git fetch origin && git ls-remote --heads origin`,确认没有 `feat/v2-contrast` 同名分支,再 `git switch -c feat/v2-contrast origin/v2-dev`。**开工后回我一句「收到,开始」。**
背景:`docs/handoff/v2-audit.md` 的 P2(次级文字对比度系统性不足)。token 已定并落地:`--c-mute-on-dark`(`#9a968b`,深底 6.13:1)与 `--c-mute-on-light`(`#5e5c57`,纸白 5.76:1)。规则见 `docs/QUALITY.md` §4:次级文字只许用这两档,不许 `rgba(...)` 或手写 hex 造灰,更不许在半透明文字上再叠 `opacity`。
**范围一:纯 `rgba` 文字色不达标的 15 处(我已按公式算过,行号以最新 `origin/v2-dev` 为准,改之前先 grep 复核)**
- `features/insights/RatingBoard.module.css:87`(浅底 alpha .32 → 2.1:1)
- `features/report/cards.module.css:400`(深底 alpha .26 → 2.2:1;这是月报海报,**导出成图的**,改后必须重导一张确认观感没崩)
- `pages/Badges/Badges.module.css:171, 240`(深底)
- `pages/Home/Home.module.css:176, 482, 509, 535`(浅底)、`584`(深底)
- `pages/Insights/Insights.module.css:206`(深底)
- `pages/Settings/Settings.module.css:99, 156, 163`(浅底)、`226`(深底)
- `pages/Stats/Stats.module.css:464`(深底)
**范围二:落在纸白卡片上的 `var(--c-grey)`**(它在纸白上只有 3.14:1,在深底上 4.98:1 是合格的)。`Log`、`SessionDetail`、`History`、`features/log/*` 里有近 40 处用了 `var(--c-grey)`,**其中大部分落在深色背景上,是合格的,不要一刀切**。必须逐处确认它**实际渲染在什么底色上**(看父级 `background`,别靠 grep 猜),只有落在纸白/白底上的才换成 `--c-mute-on-light`。
**范围三:报告 P5**:`Badges.module.css` 的 `.cardEn`、`.cardDate`(蓝/橙底上 8px 小字,3.36–3.75:1)。这是字号加底色的问题,灰档解决不了:要么提高字号/字重,要么换成该底色上对比度合格的文字色;**别为此新增 token**,改完在交接文档写明选了哪种。
**不要改**:`tokens.css`、`QUALITY.md`、`src/pages/Calendar/`、`src/features/routes/`(日历窗口在改,会冲突)、`src/features/insights/GymFeelCard*`(刚合并,先别碰)、任何 `.tsx` 的逻辑。只改 CSS。alpha 很低(< .3)的多半是装饰或禁用态,逐处判断,刻意保留低对比的在交接文档里列清楚并说明原因。
验收:
1. 用 axe-core 对 `/` `/badges` `/settings` `/stats` `/insights` `/log` `/history` `/session/:id` 跑 `color-contrast`(演示数据:`window.__store.getState().loadDemo()`),**改动前后各跑一次**,在交接文档里列出每页的条数变化。axe 装在仓库外的 `/tmp/audit`,**不要装进仓库,不要改 package.json**。
2. 对比度改了之后层级不能塌:次级文字仍要比正文淡、比禁用态深。每个页面截一张 375×812,合成联系图看。
3. 月报海报重新导出一张 PNG,和改前对比。
4. `tsc` 干净、build 无警告、测试全绿。
5. 交接文档 `docs/handoff/v2-contrast.md`:每处改了什么、每页 axe 前后条数、刻意保留的清单、P5 选了哪种方案。
只推自己的分支,不推 main,不合并。做完通知我验收。卡住超过两轮就写进交接文档并停下来问我。

## 暂不开(需要你先决定)
- **评分「基数说明」**:要等评分公式用真实数据校准过;你没导出数据,所以先不动。
- **V2.1 后端 / V2.2 排行榜 / 搭档**:要先定账号方式、隐私政策、存储与流量费用,见 `ROADMAP-V2.md` §6、§8。
- **V3 视频 AI**:不排期。

## 主控自己做
- iPhone 实测通过后把 V2 合进 `main`(会同时更新 Cloudflare 与 github.io);
- 本地 `main` 与 `origin/main` 分叉的整理;
- Actions 里的 Node 20 弃用提醒;旧 worktree(w1~w3)清理;Toast 的 action 槽位。
