# T4 · 次级文字对比度统一(交接)

**窗口**:T4(新开窗口)· 分支 `feat/v2-contrast`(从 `origin/v2-dev` d2eccda 拉,改完 rebase 到最新)
**日期**:2026-12-06 · **只改 CSS**,没有动 `tokens.css` / `QUALITY.md` / 任何 `.tsx` 逻辑。
**结论**:任务书的 15 处、范围二的纸白 `var(--c-grey)`、P5 三块全部处理完;8 条验收路由的 axe `color-contrast`
**41 → 0**(`/badges` 19→0、`/` 7→0、`/settings` 9→0、`/stats` 3→0、`/log` 2→0、`/insights` 1→0、`/history` `/session/:id` 本来就是 0)。
弹层/空状态另扫 9 个场景,**43 → 1**,剩下 1 处是橙色档缺档(见 §5),需要主控定。

**没有新增 token。** 两处「同一组件两种底色」用局部 CSS 变量解决(§2.B)。

---

## 0. 方法与复现(脚本不入库)

axe-core **4.14.1** 装在 `/tmp/audit`(与 T3 同一份,没有进仓库、没改 `package.json`)。
截图/导出脚本都在 `/tmp/audit`:`t4-contrast.py`(8 路由)、`t4-modals.py`(弹层/空状态)、
`t4-flows.py`(记录页 composer / 收工小结)、`t4-shots.py`、`export-poster.py`。

```bash
export PATH=$HOME/.local/node/bin:$PATH
npx vite --port 5105 --host 127.0.0.1            # 改动后
git worktree add /tmp/sendit-t4base d2eccda      # 改动前(同 node_modules,端口 5109)
python3 /tmp/audit/t4-contrast.py out.json http://127.0.0.1:5105
```

数据:每条路由先 `window.__store.getState().loadDemo()`,视口 375×812、DPR 1(截图 DPR 2)。
改动前/后各跑一次,结果见 §3。**axe 只跑 `color-contrast` 一条规则**,其它规则不在本任务范围。

---

## 1. 范围一:纯 `rgba` 文字色(任务书的 15 处)

| 文件 · 选择器(原行号) | 原来 | 现在 | 对比度 |
|---|---|---|---|
| `insights/RatingBoard.module.css` `.numberAlt` (87) | `rgba(11,11,11,.32)` | `rgba(11,11,11,.5)`(**主控 2026-12-06 定的例外**) | 2.1 → 4.33(52–84px 占位大字,大字门槛 3:1 达标) |
| `report/cards.module.css` `.badgeGhost` (400) | `rgba(242,238,227,.26)` | `--c-mute-on-dark` | 2.2 → 6.13 |
| `Badges/Badges.module.css` `.card.locked` (171) | `rgba(242,238,227,.45)` | `--c-mute-on-dark` | 4.04 → 6.13 |
| `Badges/Badges.module.css` `.footnote` (240) | `rgba(242,238,227,.4)` | `--c-mute-on-dark` | 3.42 → 6.66 |
| `Home/Home.module.css` `.monthMeta` (176) | `rgba(11,11,11,.5)` | `--c-mute-on-light` | 3.55 → 5.76 |
| `Home/Home.module.css` `.recentDate` (482) | `rgba(11,11,11,.55)` | `--c-mute-on-light` | 4.2 → 5.76 |
| `Home/Home.module.css` `.recentLabel` (509) | `rgba(11,11,11,.5)` | `--c-mute-on-light` | 3.55 → 5.76(渲染 3 处) |
| `Home/Home.module.css` `.emptyDate` (535) | `rgba(11,11,11,.5)` | `--c-mute-on-light` | 3.55 → 5.76(空状态) |
| `Home/Home.module.css` `.footMono` (584) | `rgba(242,238,227,.45)` | `--c-mute-on-dark` | 4.03 → 6.66 |
| `Insights/Insights.module.css` `.algo` (206) | `rgba(242,238,227,.38)` | `--c-mute-on-dark` | 3.18 → 6.66 |
| `Settings/Settings.module.css` `.count` (99) | `rgba(11,11,11,.55)` | `--c-mute-on-light` | 4.2 → 5.76 |
| `Settings/Settings.module.css` `.rowDesc` (156) | `rgba(11,11,11,.55)` | `--c-mute-on-light` | 4.2 → 5.76(渲染 4 处) |
| `Settings/Settings.module.css` `.chev` (163) | `rgba(11,11,11,.5)` | `--c-mute-on-light` | 3.9 → 5.76 |
| `Settings/Settings.module.css` `.meta dt` (226) | `rgba(242,238,227,.45)` | `--c-mute-on-dark` | 4.04 → 6.13(渲染 4 处) |
| `Stats/Stats.module.css` `.footnote` (464) | `rgba(242,238,227,.4)` | `--c-mute-on-dark` | 3.42 → 6.66 |

任务书之外、但 axe 在验收页面上抓到的同类项(一并处理,原因写在代码注释里):

| 文件 · 选择器 | 原来 | 现在 | 说明 |
|---|---|---|---|
| `Home/Home.module.css` `.reportSub` (430) | `rgba(11,11,11,.72)` on `--c-orange` | `var(--c-ink)` | 4.32 → 5.80。橙底上 `--c-mute-on-light` 只有 2.69,只能用深色;选 `--c-ink` 而不是 `--c-black`(6.31)是为了比标题略轻 |
| `Stats/Stats.module.css` `.statBlue .statLabel/.statNote` | 白字 `opacity .82/.75` | `--c-paper` + `opacity:1` | 4.48 / 3.98 → 5.09。蓝底上纸白 5.09、白 5.91,都没有灰档可用 |
| `Insights/Insights.module.css` `.thinNote` (182) | `rgba(242,238,227,.5)` | `--c-mute-on-dark` | ≈4.7 → 6.2。axe 扫不到(只有「数据太少」态才渲染),`.thin` 是 5% 荧光绿底,`.5` 压上去刚好擦过 4.5,顺手按同一规则统一 |

## 2. 范围二:落在纸白/白底上的 `var(--c-grey)`

`var(--c-grey)` 在纸白上 **3.14:1**(不合格)、在 `--c-ink` 上 **4.98:1**(合格)、在 `--c-black` 上 5.41:1(合格)。
所以**没有一刀切**:先把 8 条路由上实际渲染的 `#8a867b` 文字全部用脚本连父级 background 一起算了一遍
(见 §3 的结论:history / session 的 33+33 处全部落在 ink / black 上,本来就合格),再逐处读 CSS 确认
弹层、placeholder、空状态这些 axe 扫不到的落点。

**A. 改了(全部改成 `--c-mute-on-light`)**

| 文件 · 选择器 | 实际底色 | 对比度 |
|---|---|---|
| `Log/LogPage.module.css` `.startLabel` (152) | `.startCard` 纸白 | 3.14 → 5.76 |
| `Log/LogPage.module.css` `.sheetLabel` (201) | 弹层纸白 | 3.14 → 5.76 |
| `Log/LogPage.module.css` `.sheetInput::placeholder` (213) | 白底 input | 3.14 → 6.68 |
| `SessionDetail/SessionDetailPage.module.css` `.fieldLabel` (114) | 弹层纸白 | 3.14 → 5.76 |
| `SessionDetail/SessionDetailPage.module.css` `.input::placeholder` (126) | 白底 input | 3.14 → 6.68 |
| `History/SessionTicket.module.css` `.dim` (109) | 票券纸白卡 | 3.14 → 5.76 |
| `features/log/ClimbEditor.module.css` `.groupLabel` (12) / `.fieldLabel` (44) | 弹层纸白 | 3.14 → 5.76 |
| `features/log/ClimbEditor.module.css` `.input::placeholder` (58) | 白底 input | 3.14 → 6.68 |
| `features/log/ui.module.css` `.toastExtra` (112) | 纸白 Toast | 3.14 → 5.76 |
| `features/log/EndSummary.module.css` `.heroDot` (33) | 收工小结纸白 | 3.14 → 5.76 |
| 同上 `.hardestLabel` (59) / `.detail` (68) / `.badgeLabel` (96) / `.badgeEmpty` (121) | 纸白 | 3.14 → 5.76 |
| 同上 `.badge i` (120) | `.badge` 白底 | 3.14 → 6.68 |
| `ui/Sheet.module.css` `.subtitle` (70) | **所有弹层的副标题,纸白** | 3.14 → 5.76 |

> `ui/Sheet.module.css` 不在任务书列的目录里,但它是全站弹层副标题,`.panel` 恒为 `--c-paper`,
> EndSummary / SessionDetail / Log / Stats 的副标题都在这里发灰。3.14:1 是实打实的不达标,所以一起改了。
> T6 上收 `src/ui/` 时请留意这条已经有 token,不要再改回 `--c-grey`。

**B. 同一组件两种底色 → 局部 CSS 变量(不新增 token)**

| 文件 | 用法 |
|---|---|
| `features/log/ui.module.css` `.holdLabel` | `color: var(--hold-label, var(--c-mute-on-light))` |
| `features/log/ClimbComposer.module.css` `.panel` | `--hold-label: var(--c-mute-on-dark)`(记录页 composer 是 `--c-ink` 深色面板) |
| `ui/NumberStat.module.css` `.label` | `color: var(--stat-label, var(--c-mute-on-dark))` |
| `features/log/EndSummary.module.css` `.stats` | `--stat-label: var(--c-mute-on-light)`(收工小结是纸白) |

`HoldColorPicker` 编辑弹层(纸白)和记录页 composer(深底)都用;`NumberStat` 记录页战绩格(ink)和
收工小结(纸白)都用。默认值各自给「多数场景」那一档,另一处用父级变量覆盖,纯 CSS,没碰 `.tsx`。

**C. 刻意没改的 `var(--c-grey)`(逐处确认过是深底)**

- `History/*`、`SessionDetail/*` 里除上面两行之外的全部(`.week` 4.98、`.topLabel` 5.41、`.dateMeta` 5.41、
  `.doneTag` 5.41、`.listHint` 5.41、`.sub`/`.monthCn` 5.41、`.emptySub` 5.41)——父级是 `--c-ink` / `--c-black`。
- `features/log/ClimbRow.module.css` `.sub`/`.note`/`.time`/`.chevron`(4.98)——行卡 `.row` 是 `--c-ink`。
- `features/log/ClimbComposer.module.css` `.panelHint`/`.fieldLabel`、`.input::placeholder`——ink 面板 / 黑底输入框。
- `ui/Stepper.module.css` `.label`(4.98)——两处调用都在深色面板内。
- `features/video/SessionFilmStrip.module.css` `.hint`(5.41)——`--c-black` 上。
- `ui/dev/UiShowcase.module.css` 与 `ui/NumberStat` 展示页——`/dev/ui` 是开发展示页,不在验收路由里。

## 3. P5:徽章 8px 小字(`.cardEn` / `.cardDate`)

**选的是「换成该底色上对比度合格的文字色」,不加字号。**

- 原来两行都是 `opacity: .65/.7` 压在继承色上(锁定卡还叠了 `.45` 的文字色 = 双重透明),
  既违反 QUALITY §4「不许在已经半透明的文字上再叠 opacity」,也过不了 AA。
- 现在去掉 opacity,按卡片底色给实色:`.rare`(蓝)`--c-paper` 5.09 / `.epic`(橙)`--c-black` 6.31 /
  `.locked`(ink)`--c-mute-on-dark` 6.13 / 纸白与荧光卡 `--c-mute-on-light` 5.63–5.76。
- **试过字号 +1px(9px),「FLASH HAT-TRICK」会断成两行**(小卡片里很难看),所以退回 8px,只换颜色。
  层级靠字号(8px vs 14px 名称)和字重区分,实测截图里锁定卡仍明显比解锁卡暗。

## 4. axe `color-contrast` 前后条数

**8 条验收路由(演示数据,375×812)**

| 路由 | 改前 | 改后 |
|---|---|---|
| `/` | 7 | **0** |
| `/badges` | 19 | **0** |
| `/settings` | 9 | **0** |
| `/stats` | 3 | **0** |
| `/insights` | 1 | **0** |
| `/log` | 2 | **0** |
| `/history` | 0 | 0 |
| `/session/:id` | 0 | 0 |
| **合计** | **41** | **0** |

`/history` 与 `/session/:id` 本来就是 0:它们的 `var(--c-grey)` 全部落在 `--c-ink` 深底上(4.98:1),
本次没有为了「统一」去动它们 —— 这也是任务书说的「不要一刀切」。

**补扫:弹层 / 空状态 / 记录流程(axe 默认只扫首屏,这些场景原来没被检查过)**

| 场景 | 改前 | 改后 |
|---|---|---|
| `/session/:id` 点开线路 → ClimbEditor 弹层 | 7 | **0** |
| `/session/:id` 「编辑日期、岩馆和备注」弹层 | 4 | **0** |
| `/session/:id` 点「结束」 | (改前点击不稳定) | 0 |
| `/log` 首屏(开始页) | 2 | **0** |
| `/log` 空数据 | 2 | **0** |
| `/` 空数据 | 4 | **0** |
| `/stats` 空数据 | 3 | **0** |
| `/badges` 空数据 | 29 | **0** |
| `/history` 空数据 | 0 | 0 |
| `/log` 记一条(深色 composer) | 0 | 0 |
| `/log` 更多选项(岩点 / 线路名) | 0 | 0 |
| `/log` 收工小结 EndSummary | 8 | **1**(见 §5) |

## 5. 刻意保留的低对比 / 没修的(诚实写)

1. **`/insights` 的 `.numberAlt`「还不够」是全站唯一的 `rgba` 例外值。**
   52–84px 占位大字,WCAG 大字门槛 3:1,`rgba(11,11,11,.5)` = 4.33:1 达标。
   之前试过 `--c-mute-on-light`(5.76),效果是「还没有评分」的空态变成整张卡上最重的字 —— 主控
   (2026-12-06)定了保留 4.33 这版。**如果哪天想让所有文字都走 token,这一处是唯一需要「大字专用浅档」的地方。**
2. **`/log` 收工小结的橙色 —— 已收口(2026-12-06 主控批了 `--c-orange-dark`)。**
   原来 `.kicker`「THAT'S A WRAP」(10px)、`.heroFlash`(14px)、`NumberStat tone="orange"` 的 30px FLASH 数字
   都是 `--c-orange` 压纸白 = **2.68:1**。现在统一走 `#b03a00`(纸白 5.24 / 白底 6.09):
   `.kicker` 与 `.heroFlash` 直接改色;`NumberStat` 的 `.orange` 加了 `--stat-orange` 变量,
   由 `EndSummary .stats` 覆盖成深橙档(和 `--stat-label` 同一套局部变量做法,深底场景不受影响)。
   **收工小结现在 axe `color-contrast` = 0。**
3. **深底上 `alpha ≥ 0.5` 的 rgba 文字保持原样**(`Stats:40/63/267`、`Home:50/124/300/331/396/551/622/642`、
   `Badges:39/243`、`Insights:38/62/143/175/198`、`Settings:32/65/208`、`SessionDetail:65`,共 23 处)。
   按公式算全部 ≥4.75:1(`.5` 压在 `--c-black` 上 4.75、压在纸白上 5.7+),axe 也不报。
   任务书只把 0.4–0.45(深底)/ 0.5–0.55(浅底)判为不达标,这些不在其中;`rgba` 造灰的彻底清理属于 T6。
4. **禁用态 / 装饰**:`.row:disabled { opacity: .42 }`、`.card.locked .cardIcon { opacity: .55 + grayscale }`
   保留低对比 —— 这是「不可用」的语义,不是可读性问题。所有 `border` / `background` / `text-shadow` /
   `-webkit-text-stroke` 的 rgba 一律没动(不是文字色)。
5. **`/report` 的徽章空态**:`.badgeGhost` 三个图标是 `aria-hidden` 装饰,现在给到 6.13:1 是「刚好可见」,
   比原来 2.2:1 清楚但不会抢过旁边的正文。已导出对照(见 §6),观感没崩。
6. **`ui/NumberStat` 的 `.suffix`**:`opacity: .65` + `color: var(--c-paper)`,在纸白底上会隐形。
   目前 `EndSummary` 不传 `suffix`,展示页在深底,所以还没暴露。**留给 T6 一起改**。

## 6. 截图 / 导出对比

- 8 条路由各一张 375×812(DPR 2),改动前 / 改动后并排成联系图:`/tmp/audit/shots/contact-sheet.png`。
- 6 张滚动到次级文字密集处(首页最近一次、设置行、数据页脚、分析页脚、记录页开始卡、历史列表)
  的前后对照:`/tmp/audit/shots/contact-detail.png`。
- 层级判定:次级文字仍然明显比正文淡(纸白上 5.76 vs 21:1),比禁用态深;没有出现「次级文字和正文一样重」。
- **月报海报**:`/report/2026-12` →「海报」→「保存图片」,**改动前 / 改动后导出的 PNG 字节完全一致**
  (`md5 9fb84d40…`,`1080×1920`),说明导出链路没有回退。
- **`cards.module.css:400` 实际不在海报里**(`features/report/cards.tsx` 是 `/report` 页上的战报卡片轮播,
  海报导出走 `features/poster`),所以另外把「07 本月称号」那张卡片按 750 宽元素截图做了前后对照
  (`/tmp/audit/before-badgecard.png` / `after-badgecard.png`):三个幽灵徽章从几乎看不见变成清楚的占位,没有抢戏。

## 7. 门禁

- `npx tsc --noEmit` 干净。
- `npm run build` 无 warning。
- `npm test` 320 passed / 15 files。

## 8. 契约缺口 / 交接给 T6

1. ~~需要 `--c-orange` 的深色档~~ —— **已落地**:`tokens.css` 的 `--c-orange-dark: #b03a00`
   (主控 2026-12-06 批准新增,纸白 5.24 / 白底 6.09)。**只许用在浅底上**;深底上用会和 `--c-ink` 糊成一片。
   全站还有几处橙色压深底的文字(`LogPage .pastTag/.heroDot`、`Videos .kicker`、`ClimbComposer .notice`),
   那里 6.3:1 本来就合格,保持 `--c-orange` 不动。
2. `src/ui/Sheet.module.css` `.subtitle`、`src/ui/NumberStat.module.css` `.label` 现在依赖
   `--hold-label` / `--stat-label` 两个**局部**变量。T6 上收 `src/ui/` 时,如果把这些组件搬到别处,
   记得把覆盖变量的规则一起搬,并且不要让它们退回到 `--c-grey`。
3. `rgba(...)` 造灰在全仓还有约 200 处(边框/背景/低 alpha 文字),本次只清了不达标且属于本任务范围的部分。
   T6 做「UI 一致性上收」时是彻底收口的好时机。

## 9. 我认为还可以更好的四件事

1. **axe 的假阴性要当心。** 它的 `color-contrast` 在遇到「背景无法判定」时会进 `incomplete` 而**不算违规**
   ——报告数字会看起来比实际干净。我在 `/history` 上就撞到过:同一页一次跑出 270 条 `incomplete`
   (旧票券卡上有个伪元素),隔几分钟又变 0。**验收时请一并看 `incomplete` 的条数,不要只看 violations。**
   本次所有结论都用「渲染出来的计算色 + 最近的不透明祖先背景」独立算过一遍,不只依赖 axe。
2. **axe 默认只扫首屏**。这次补扫的 12 个弹层/空状态场景里,改前有 43 条违规是主扫描永远看不到的
   (EndSummary 8 条、ClimbEditor 7 条、badges 空态 29 条)。建议把这类场景写进常规验收脚本。
3. **8px 的英文副名**(徽章 `cardEn`、票券日期)已经到小字下限了。颜色修好之后仍偏小,
   如果后续允许改布局,把卡片三列改两列、字号提到 10px 是更彻底的解法。
4. **伪元素里的文字对 axe 完全不可见**(2026-12-06 复核 `/calendar` 时发现)。`MonthGrid.module.css` 的
   `.count::after { content: attr(data-count) }` 把日历格子上的「几条线」从 DOM 文字挪进了伪元素,
   于是 axe 的 `color-contrast` 从此看不到这个数字 —— **现在它是对的**(荧光绿 `#c6ff00` 压黑芯片 `#0b0b0b`,约 15:1),
   但将来谁改 `.count` 的颜色,没有任何门禁会拦。读屏没受影响:格子的 `aria-label` 里仍然有「去了 1 次 · 3 条」。
   **凡是把文案搬进 `::before` / `::after` / `attr()` 的地方,都要自己去核一遍对比度。**

---

**分支状态(2026-12-06 收尾)**:`feat/v2-contrast` 与后续的 `feat/v2-orange-dark` 都已合进 `v2-dev`
(`d61d0cf` 与 `d34a41c`),两个临时分支和 `/tmp` 下的对照 worktree 已删除;`feat/v2-contrast-aa`
(并行窗口的同一任务)先在 `807c9a1` 合入,内容已被本分支的超集版本取代,详见文末附注 2。

> 附注 1:本窗口 rebase 时分支上带了一个不属于本任务的提交 `73be657 docs: V3 UI 收敛任务书`
> (看起来是主控在同一个工作目录里提交的,`docs/briefs/V3-ui-refresh.md`)。没有动它,合分支时留意一下。
>
> 附注 2:**合并记录(2026-12-06)**。开工时有另一个 worktree `/home/h-youmimier/code/sendit-contrast`
> 在分支 `feat/v2-contrast-aa` 上做了同一件事(同样的 41→0),主控已于 `807c9a1` / `f29a87e` 把它合进
> `origin/v2-dev`。本分支随后合入 `v2-dev`,冲突 7 个文件**全部解析为本分支版本**(本分支是它的超集:
> 多改了 `SessionDetailPage` 的弹层标签与 placeholder、`SessionTicket .dim`、`ui/NumberStat .label`)。
> 被取代的 AA 写法(同样达标,只是没用 token):`.reportSub` 用 `rgba(11,11,11,.85)`(5.37)、
> `.statBlue` 用白字 `.9/.85`(5.08 / 4.69,保留两级层次)、徽章 `cardEn/cardDate` 用 `rgba`。
> `.numberAlt` 已经按主控的意思统一成同一值(`rgba(11,11,11,.5)`,4.33:1)。
> 若之后想回退到 AA 的某处写法,`git show 807c9a1:<路径>` 可以直接取。

> 附注 3:**合并事故:我在 `d61d0cf` 里整份覆盖了 V3 首页样式表(已由 `3644b7c` 修复)。**
> 事故:`feat/v2-contrast` 合入 `v2-dev` 时,`src/pages/Home/Home.module.css` 有冲突,我用
> `git checkout --theirs` **整份**取了自己那一版;而我那版是从旧基线长出来的,**不含 V3 W1 窗口重写过的首页**。
> 实测那次合并对该文件**删除 216 行、新增 464 行**,等于把 V3 首页设计整份盖掉,`/` 回到旧版构图。
> 另一个窗口在 `3644b7c fix(home): 恢复 V3 首页样式表(对比度分支合并时被旧版 644 行覆盖)` 恢复了过来;
> 复核后 V3 设计与本次对比度修改**共存,`/` 的 axe color-contrast = 0**。
>
> **根因**:`--theirs` / `--ours` 只在一侧**没有独立改动**时才安全。首页在我开分支之后被别人整体重写过,
> 我却把它当成「同一份内容的两版」整份取了一边。
>
> **教训(给后来的窗口)**:
> 1. 冲突要**逐 hunk** 看,确认对方是不是在这段时间里整体重写过这个文件;不是只改颜色就别整份取。
> 2. 合之前先 `git log --oneline <merge-base>..HEAD -- <冲突文件>`,看对方分支上有没有对该文件的**结构性**改动。
> 3. 合并后至少对**冲突文件对应的页面**重跑一次 axe,并肉眼看一眼截图 —— 这次正是样式表被整份替换,
>    axe 可能仍然全绿(旧版首页的对比度本来也修过),光看数字发现不了。
> 4. 其余 6 个冲突文件(`Badges` `Stats` `RatingBoard` `log/ui` `ClimbComposer` + 本文档)已逐个比对,
>    改动量都在 2–11 行、全是颜色值,没有整份覆盖;`Badges`/`Stats` 后来还被 v3-w3 整体重写过。
