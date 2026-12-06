# P3 · aria-label 与可见文字不一致 —— 修完交接

**分支**:`feat/v2-label-p3`(worktree `~/code/sendit-label`,基线 `origin/v2-dev` = 535414b)
**来源**:`docs/handoff/v2-audit.md` 的 P3(WCAG 2.5.3 Label in Name)。
**结论**:7 条路由的 `label-content-name-mismatch` **72 → 0**;全量 axe 扫下来没有新增违规,`tsc` / `build` / 320 个测试全绿。

| 路由 | 改前 | 改后 |
|---|---|---|
| `/history` | 27 | **0** |
| `/badges` | 14 | **0** |
| `/session/:id` | 12 | **0** |
| `/stats` | 8 | **0** |
| `/videos` | 6 | **0** |
| `/calendar`(演示数据 + `__calSeed('multi')`) | 5 | **0** |
| 其余(`/` `/log` `/insights` `/settings`) | 0 | 0 |
| **合计** | **72** | **0** |

---

## 1. 怎么修的(统一原则)

**可见文字必须是可访问名字的一部分**。两种做法,按场景选:

1. **可见文字已经把事说清了 → 删掉 `aria-label`,让名字由内容算**(徽章卡、墙卡片、带完整信息的行/卡)。
2. **需要补语义 → 用 `.sr-only` 追加,而不是用 `aria-label` 覆盖**(历史卡补「查看详情」、线路行补「点击编辑」、视频卡补日期岩馆、拍视频按钮补「给这次攀岩加一段视频」)。

| 文件 | 改动 | 名字变成 |
|---|---|---|
| `pages/History/SessionTicket.tsx` | 删 `aria-label`,末尾加 `sr-only`「,查看详情」 | 「04 周五 岩时攀岩馆 11 条 7 完攀 4 FLASH 最高 V5 ,查看详情」 |
| `features/log/ClimbRow.tsx` | 删 `aria-label`,末尾加 `sr-only`「,点击编辑」 | 「V6 PROJECT ×2 19:28 还在磨 ,点击编辑」 |
| `pages/Badges/index.tsx` | 删 `aria-label` | 「初次登场 FIRST SEND 2026-08-19」/ 未解锁「夜猫子 NIGHT OWL 0 / 1」 |
| `pages/Videos/index.tsx` | 删 `aria-label`,开头加 `sr-only`「12 月 3 日 岩时攀岩馆的视频:」 | 「…的视频: 0:04 3 MB 整场」 |
| `features/video/SessionFilmStrip.tsx` | `aria-label` 改成开头 `sr-only` | 「给这次攀岩加一段视频: + 拍一段」 |
| `pages/Calendar/WallCard.tsx` | 删 `.hit` 的 `aria-label` | 整张墙卡的可见文字 |
| `pages/Calendar/MonthGrid.tsx` | 名字以日期数字开头:`${day} 日,${date},…` | 「3 日,2026-12-03,去了 1 次 · 3 条」 |
| `features/charts/GradeBars.tsx` | 名字以可见的「总数 + V 级」开头 | 「62 V4,共 62 条,完攀 47 条,Flash 22 条」 |

## 2. 两个不那么显然的坑(以后改 aria 的前车之鉴)

1. **axe 的判定是「可见文字的 token 必须作为**连续子序列**出现在名字里」,而且 `aria-hidden` 的可见文字**也算**(它只跳过 `display:none` / 不可见的元素)。
   - 日历格子里的条数徽章是 `aria-hidden` 的,但肉眼可见 → 可见文字变成「33」(日期 3 + 条数 3),怎么改名字都对不上。最后把条数改成 **CSS `attr(data-count)` 渲染**(`.count::after{content:attr(data-count)}`),DOM 里不再有这段文字,画面一模一样。
2. **SVG 里相邻的两个 `<text>` 会粘成一个 token**「2V3」。在两条 `<text>` 之间插一个 `{' '}` 就分开了(不影响渲染)。

## 3. 自测

- axe-core 4.14.1,`npm run build` + `vite preview`(仓库外 `/tmp/audit`)。
- `label-content-name-mismatch`:上表 72 → 0。
- 全量规则回归:9 条路由 `color-contrast` 仍是 0;`/stats` 只剩 63 处 `aria-prohibited-attr`(这是 P4,归 W3,本次没动)。
- 读屏名字抽查(见 §1 表格右列),都比原来的「看着的字和念出来的字不一样」正常。
- 截图:`p3-sheet.png`(历史 / 详情 / 相册并排)、`p3-cal.png`(日历条数徽章用 attr 渲染后依旧显示)——**布局与改动前一致**,`sr-only` 没有占位。
- `npx tsc --noEmit` 干净;`npm run build` 无 warning;`npm test` **320 passed**。

## 4. 已知问题 / 需要主控注意

1. **我动了 `src/pages/Calendar/`**(`MonthGrid`、`WallCard`),那是日历窗口的目录 —— 合并前先确认日历窗口手上没有同一处的改动,否则会冲突。
2. 名字变长了:历史卡和墙卡片现在会把整张卡的内容念一遍(准确,但啰嗦)。如果希望更短,后续可以改 `aria-labelledby` 指向一个精简的隐藏片段,不影响本次的合规性。
3. 本次**没做**:P4(`/stats` 63 处 `aria-prohibited-attr`,W3)、P6(`/report/:ym` 缺 landmark,W4)、P7(难度柱焦点态)。P2 的对比度已经在 `v2-dev` 里,本次没有回退。
4. 只测 375×812 + 演示数据;`/calendar` 用的是 `__calSeed('multi')`。
