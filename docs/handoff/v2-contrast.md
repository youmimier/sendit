# T4 · 次级文字对比度统一(交接)

**分支**:`feat/v2-contrast-aa`(worktree `~/code/sendit-contrast`,基线 `origin/v2-dev` = d2eccda)
**窗口**:本次由sendit-aa 执行(主控指派「替换 muted」)。**如果另有一个 `feat/v2-contrast` 窗口也在交同名文件,合并时按内容取舍,别两个都合。**
**结论**:范围内 9 条路由 + 5 个交互态的 `color-contrast` 全部归零;**只改 CSS 颜色,没动任何 `.tsx`、没新增依赖、没碰 `tokens.css` / `QUALITY.md` / `Calendar/` / `features/routes/` / `GymFeelCard*`。**

---

## 1. 改了什么

| 文件 | 选择器 | 旧 | 新 | 理由 |
|---|---|---|---|---|
| `pages/Home/Home.module.css` | `.monthMeta` `.recentDate` `.recentLabel` `.emptyDate` | `rgba(11,11,11,.5/.55)` | `--c-mute-on-light` | 纸白底 3.55 / 4.2 → 5.76 |
| 同上 | `.footMono` | `rgba(242,238,227,.45)` | `--c-mute-on-dark` | 黑底 4.03 → 6.66 |
| 同上 | `.reportSub` | `rgba(11,11,11,.72)` | `rgba(11,11,11,.85)` | **橙底** 4.32 → 5.37;彩色底不能用灰档,只把墨色加深 |
| `pages/Settings/Settings.module.css` | `.count` `.rowDesc` `.chev` | `.55/.5` 墨色 | `--c-mute-on-light` | 纸白 4.2 → 5.76 |
| 同上 | `.meta dt` | `rgba(242,238,227,.45)` | `--c-mute-on-dark` | 黑底 4.04 → 6.66 |
| `pages/Stats/Stats.module.css` | `.footnote` | `.4` 纸白 | `--c-mute-on-dark` | 3.42 → 6.66 |
| 同上 | `.statBlue .statLabel` / `.statBlue .statNote` | 白字 + `opacity .82/.75` | `rgba(255,255,255,.9/.85)` + `opacity:1` | **蓝底** 4.48 / 3.98 → 5.08 / 4.69;蓝底上白字最多 5.91,只能提亮 |
| `pages/Insights/Insights.module.css` | `.algo` | `rgba(242,238,227,.38)` | `--c-mute-on-dark` | 3.18 → 6.66 |
| `features/insights/RatingBoard.module.css` | `.numberAlt` | `rgba(11,11,11,.32)` | `rgba(11,11,11,.5)` | **例外**:78px 占位大字,按「大字 3:1」做到 4.33;用 token 会把空态做成视觉主角(见 §3) |
| `features/report/cards.module.css` | `.badgeGhost` | `rgba(242,238,227,.26)` | `--c-mute-on-dark` | 月报「本月新徽章」的 3 个空位图标,2.2 → 6.66(观感见 §5) |
| `pages/Badges/Badges.module.css` | `.card.locked` | `rgba(242,238,227,.45)` | `rgba(242,238,227,.6)` | ink 底 4.05 → 6.27(锁定卡文字/英文名/日期都跟着走) |
| 同上 | `.cardEn` `.cardDate` | `opacity .65 / .7` | 去掉 opacity,默认 `rgba(11,11,11,.72)` | 见 §4(P5) |
| 同上 | 新增 `.card.rare/.epic/.locked` 覆盖 | — | 白 `.88` / 黑 `.85` / `inherit` | 蓝底 4.92、橙底 5.37、锁定卡跟随 6.27 |
| 同上 | `.footnote` | `rgba(242,238,227,.4)` | `--c-mute-on-dark` | 3.42 → 6.66 |
| `pages/Log/LogPage.module.css` | `.startLabel` `.sheetLabel` `.sheetInput::placeholder` | `var(--c-grey)` | `--c-mute-on-light` | 实测落在纸白:3.14 → 5.76 |
| `features/log/ClimbEditor.module.css` | `.groupLabel` `.fieldLabel` `.input::placeholder` | `var(--c-grey)` | `--c-mute-on-light` | 编辑弹层是纸白 Sheet:3.13 → 5.76 |
| `features/log/EndSummary.module.css` | `.heroDot` `.hardestLabel` `.detail` `.badgeLabel` `.badge i` `.badgeEmpty` | `var(--c-grey)` | `--c-mute-on-light` | 收工小结是纸白 Sheet:3.14 → 5.76 |
| `ui/Sheet.module.css` | `.subtitle` | `var(--c-grey)` | `--c-mute-on-light` | 所有纸白 Sheet 共享:3.13 → 5.76 |
| `features/log/ui.module.css` | `.holdLabel` | `var(--c-grey)` | `var(--hold-label, var(--c-mute-on-light))` | **同一组件同时用在纸白弹层和深底录入面板**:默认浅底档,深底处由下一条覆盖 |
| `features/log/ClimbComposer.module.css` | `.panel` | — | `--hold-label: var(--c-mute-on-dark)` | 录入面板是 ink 底,6.13 |

> 关于 `--c-grey`:它在深底上是 4.98:1(**合格**),在纸白上是 3.14:1。所以**没有全局替换**,只换了我逐处确认落在纸白/白底上的那些(做法:在浏览器里读每个元素的 `getComputedStyle().color` 与最近的不透明祖先 `backgroundColor`,不靠 grep 猜)。

---

## 2. axe 前后(演示数据,375×812)

| 路由 | 改前 `color-contrast` | 改后 |
|---|---|---|
| `/` | 7 | **0** |
| `/history` | 0 | 0 |
| `/log` | 2 | **0** |
| `/stats` | 3 | **0** |
| `/badges` | 19 | **0** |
| `/videos` | 0 | 0 |
| `/insights` | 1 | **0** |
| `/settings` | 9 | **0** |
| `/session/:id` | 0 | 0 |
| **合计** | **41** | **0** |

交互态(axe 实测):

| 状态 | 改前 | 改后 |
|---|---|---|
| `/log` 记录中 | 0 | 0 |
| `/log` 更多选项(ClimbEditor) | 0 | 0 |
| `/session/:id` 点开编辑(ClimbEditor) | **7** | **0** |
| `/insights` 数据不足(「还不够」) | 1 | **0** |
| 收工小结(EndSummary) | 未单独跑 axe,6 处 `--c-grey` 纸白文字已改,截图确认可读 | — |

其余规则(`label-content-name-mismatch` 27/12/8/12、`aria-prohibited-attr` 63)是 T3 报告里的 P3/P4,**不在本单范围**,未动、条数不变。

---

## 3. 刻意保留 / 例外(需要主控知道)

1. **`.numberAlt`(「还不够」)没走 token**:它 78px,WCAG 大字门槛 3:1,用 `--c-mute-on-light`(5.76)会把空态做成整页最重的字(见 A/B 图)。现在 4.33:1,超大字门槛 44%。**若主控要求一切走 token,改成 `--c-mute-on-light` 即可**。
2. **`.badgeGhost`(月报空徽章图标)**:这是 `aria-hidden` 的装饰 SVG,WCAG 不要求对比度;按单改成了 `--c-mute-on-dark`,2.2 → 6.66。**视觉上明显变实**(A/B 图在 `/tmp/audit/card-badge-ab.png`)。如果要保留「虚位」感觉,最低只能回调到 `rgba(242,238,227,.45)` 左右(仍 ≥4.5),再低就过不了。
3. **`.statBlue` 的两个层级**:蓝底上白字最高只有 5.91:1,所以次级文字只能用 `.9/.85` 的白,层级靠字号和字体区分 —— 蓝卡上「CLIMBS」和「305」的差别比其它色块小。
4. **`.card.locked` 整体提亮**:锁定卡的文字从 4.05 提到 6.27,和「已解锁」纸张卡的差距变小;锁定的语义现在只靠图标灰度 + 虚线边框表达。
5. 以下仍是低对比,**不是漏改**:
   - 虚线/实线边框、进度条底、贴纸阴影、marquee 轨道(非文字);
   - `.card.locked .cardIcon` 的 `opacity .55` + 灰度(图标,`aria-hidden`);
   - 禁用态按钮(设计上就该弱);
   - 相册空态的大圆/六边形装饰块(`aria-hidden`)。

---

## 4. P5(徽章 8px 小字)选了哪种方案

**保留 8px 字号,去掉 `opacity` 压暗,按每个底色给实测达标的实色**(蓝 `.88`、橙 `.85`、纸白 `.72`、锁定跟随 `.6`)。
理由:8px 放大会把三列卡片的英文名和日期挤爆(375px 下每卡约 103px 宽);换字重也过不了 4.5。层级改由字号、字距和颜色深度共同表达,不再靠透明度——这也正好落 `QUALITY.md` §4 新规「不许在半透明文字上再叠 opacity」。

---

## 5. 自测记录

- **axe**:见 §2。工具在仓库外 `/tmp/audit`(axe-core 4.14.1),`npm run build` + `npx vite preview --port 5210`。
- **截图**(375×812,均用演示数据;`/videos` 演示数据会清空,按空态看):
  - `/tmp/audit/sheet1.png`:首页 / 历史 / 记录 / 数据
  - `/tmp/audit/sheet2.png`:徽章 / 相册 / 分析 / 设置
  - `/tmp/audit/shots/session.png`、`/tmp/audit/shots/editor.png`(编辑弹层)、`/tmp/audit/dialog.png`(收工小结)
  - `/tmp/audit/card-badge-ab.png`:月报「本月新徽章」卡改前/改后并排
  - `/tmp/audit/alt-ab.png`:`/insights`「还不够」改前/改后并排
  - `/tmp/audit/poster-after.png`:**月报海报重新导出 1080×1920**,观感未崩(见下)
- **层级检查**:次级文字仍明显淡于正文/标题,且深于禁用态;纸白 Sheet(编辑弹层、收工小结)里标签是深灰、值仍是纯黑。
- **海报**:导出正常、尺寸 1080×1920、三套模板切换正常;唯一变化是「本月新徽章」的三个空位图标变实(见 §3.2)。
- **工程**:`npx tsc --noEmit` 干净;`npm run build` 无 warning;`npm test` **320 passed / 15 files**。

---

## 6. 已知问题与局限

- 只测 **375×812**;390×844、真机、横屏未测。
- 覆盖的是「能渲染出来的」状态:弹层靠脚本点开(session 编辑、记录页更多选项、收工小结);**视频播放器、海报逐卡、日历/换线(归 T2)** 没扫。
- `src/ui/Stepper.module.css .label` 仍是 `var(--c-grey)`:它现在只出现在深色面板上(4.98 合格);**哪天挪到纸白卡片上会掉到 3.14**,到时需要 `--c-mute-on-light`(这个文件属 `src/ui`,`T6` 上收时一起处理更合适)。
- `.numberAlt` 与 `.badgeGhost` 两处是判断题(§3),主控若不同意,回退成本各一行。
- 改的是共享样式 `ui/Sheet.module.css`(所有 Sheet 的副标题),会影响 `Calendar/` 的弹层外观 —— 只是变清晰,不会破坏布局;但如果你要和 T2 的分支比对截图,注意这一处差异来自本单。

---

## 7. 需要主控处理

1. 决定 §3.1(`.numberAlt` 例外值)与 §3.2(`.badgeGhost` 观感)是否接受。
2. 合并顺序:本分支只碰 CSS,和 T2 的 `Calendar/`、`features/routes/` **没有文件重叠**;如果另有一个 `feat/v2-contrast` 窗口在做同一件事,两个都合会冲突,建议只留一份。
3. 验收时如果想复跑:脚本在 `/tmp/audit/before_after.py`(9 路由)与 `states.py`(交互态),`python3 before_after.py after http://127.0.0.1:5210`。
