# T3 · 质量体检报告(axe / Lighthouse / 自扫)

**窗口**:评分窗口 `sendit-6b` · 分支 `chore/v2-audit`(从 `origin/v2-dev` c0d3562 拉)
**日期**:2026-12-05 · **结论**:8+1 条路由全部无控制台报错、无横向溢出;性能目标(≥85)已达标;可访问性问题集中在「次级文字对比度」和「aria-label 与可见文字不一致」两类,其中日历页未来日期在视觉上基本不可读,建议优先修。
**范围**:`/` `/history` `/log` `/stats` `/badges` `/calendar` `/videos` `/insights` `/settings` `/session/:id`;附加扫了 `/report/:ym`。`/dev/ui` 是开发展示页,未纳入。

**本文件是唯一改动。** 没有改 `src/`、`package.json`、`package-lock.json`,也没有往仓库装 axe / lighthouse(它们装在 `/tmp/audit`)。

---

## 0. 方法与复现

```bash
export PATH=$HOME/.local/node/bin:$PATH
npm ci && npm run build          # 构建无 warning
npx vite preview --port 5200     # 性能测试只跑构建产物,不用 dev server
mkdir -p /tmp/audit && cd /tmp/audit && npm init -y && npm i axe-core lighthouse
```

- 数据:每个路由先 `window.__store.getState().loadDemo()`,再 `reload` 到目标路由。
  `/calendar` 用 `docs/tools/cal-seed.js` 的 `__calSeed('multi')`(loadDemo 会清空换线数据)。
  `/videos`:`loadDemo()` 同样会清空视频,cal-seed 也只造换线,所以我在页面上下文里往 IndexedDB
  (`sendit-video` / `sendit-video-meta`)写了 6 条假视频元数据 + 假 Blob,让相册页渲染成有内容的列表。
- axe:`page.addScriptTag({content: axeSource})` + `axe.run(document)`(axe-core **4.14.1**,默认全规则集)。
- Lighthouse **13.7.0**,CLI 默认移动端模拟,`--only-categories=performance,accessibility`。
- Chromium:Playwright 的 `chromium-1255`;axe / 自扫视口 **375×812**(DPR 1)。
- 脚本留在 `/tmp/audit/a11y.py`、`probe.py`、`seed-videos.js`(按约束不入库)。

---

## 1. 确认是问题(按严重程度)

### P1 · 高 — 日历页「未来日期」的数字对比度 1.83:1,肉眼几乎看不见

- **现象**:月历里 15–31 号这 20 个格子的日期数字,实际渲染是 `rgba(242,238,227,0.42)` 再乘 `opacity: 0.5`,
  在 `--c-ink #161616` 上等于 **1.83:1**(axe 抓 20 处,全部同一原因)。截图确认:上半月能读,下半月是一团几乎看不见的暗灰。
- **涉及文件**:`src/pages/Calendar/MonthGrid.module.css` — `.num { color: rgba(242,238,227,0.42) }` 与
  `.future { opacity: 0.5 }`;`src/pages/Calendar/MonthGrid.tsx`(给未来日期挂 `.future`)。
- **复现**:`/calendar` → `window.__calSeed('multi')` → reload,看 12/15 之后的日期数字。
- **严重程度**:高。日期是日历的主信息,而且是「未来日期」——正是用户要规划的那一半;QUALITY §1「文字被裁切/看不清」直接命中。
- **建议谁来修**:T2 日历窗口(`sendit-52`)。若要先统一 muted 档位,就并入下面 P2 一起做。

### P2 · 中 — 次级文字对比度系统性不足:70 处、跨 7 个页面

- **现象**:axe 在 7 条路由共报 70 个 `color-contrast` 节点。分布:22 处 **<3:1**、26 处 **3–4:1**、22 处 **4–4.5:1**(4.5 是 AA 小字门槛)。

  | 路由 | <3 | 3–4 | 4–4.5 | 说明 |
  |---|---|---|---|---|
  | `/calendar` | 20 | 3 | 6 | 20 = P1;墙卡片的岩馆名/日期 4.2;`.sectionKicker`/`.archiveCount` 3.55 |
  | `/badges` | 2 | 14 | 3 | 锁定徽章英文名 2.42、解锁徽章英文名 3.36、日期 3.66 |
  | `/settings` | 0 | 0 | 9 | 全部 4.2(`#73716c` on paper) |
  | `/` | 0 | 4 | 3 | `.monthMeta` 3.55、`.recentLabel` 3.55、`.reportSub` 4.32 |
  | `/stats` | 0 | 2 | 1 | 蓝底 `.statNote` 3.98、页脚 3.42 |
  | `/log` | 0 | 2 | 0 | 「哪天 / 哪家岩馆」标签 3.13 |
  | `/insights` | 0 | 1 | 0 | 页脚「暂定算法…」3.18 |

- **根因不是某条样式写错,而是缺 token**:`src/styles/tokens.css` 只有一档 `--c-grey: #8a867b`,
  于是各页自己用 `rgba(242,238,227,0.4~0.7)` / `rgba(11,11,11,0.5)` / 手写 `#73716c` 造灰阶(全仓 CSS 共 218 处 `rgba(` 文字/边框色)。
  透明度叠在深底上必然掉到 3–4:1;再叠一次 `opacity`(P1)就掉到 1.8。
- **涉及文件**:`src/styles/tokens.css`(缺档位)+ 代表性落点:`Home.module.css`、`Badges/Badges.module.css`、
  `Calendar/{MonthGrid,Calendar,WallCard}.module.css`、`Settings/Settings.module.css`、`Stats/Stats.module.css`、
  `Log/LogPage.module.css`、`Insights/Insights.module.css`。
- **复现**:按 §0 对各路由跑 axe,过滤 `color-contrast`。
- **严重程度**:中。单条多是 7.5–10px 的副信息,但合起来是「整站灰字偏淡」,与 QUALITY §1「不接受大面积灰」、§3「键盘/读屏基本可用 + 精致」相冲。
  其中 4.2–4.48 的 22 处属于临界(差 0.02–0.3),可以判为可接受,但按 AA 仍是 fail。
- **建议谁来修**:档位由**主控**定(会碰 `tokens.css`,QUALITY 标注为冻结文件),替换由 **T4 UI 一致性窗口**统一做;各页窗口只在 T4 之前顺手修自己最刺眼的一两处。

### P3 · 中低 — `aria-label` 没有包含可见文字(70 处,6 个页面)

- **现象**:axe `label-content-name-mismatch`(WCAG 2.5.3)。手工写的 `aria-label` 与屏幕上真实显示的字不一致,
  语音控制用户念屏幕上的字无法命中这个元素。例:
  - `/history` 27 处:卡片可见「7 完攀 / 4 FLASH / 最高 V5」,`aria-label` 只说「2026-12-03 岩时攀岩馆 11 条线路,查看详情」。
  - `/session/:id` 12 处:行可见「V5 SEND ×2 19:20 磨上去了」,`aria-label` 只说「V5 磨上去了 2 次尝试,点击编辑」。
  - `/badges` 12、`/stats` 8(`g[role=button]` 的难度柱)、`/videos` 6(卡片可见时长/大小,label 只说「12 月 3 日…的视频」)、`/calendar` 5。
- **涉及文件**:`src/pages/History/SessionTicket.tsx`、`src/features/log/ClimbRow.tsx`、`src/pages/Badges/index.tsx`、
  `src/features/charts/GradeBars.tsx`、`src/pages/Videos/index.tsx`、`src/pages/Calendar/{MonthGrid,WallCard}.tsx`。
- **复现**:对应路由跑 axe,过滤 `label-content-name-mismatch`。
- **严重程度**:中低。不影响读屏朗读(aria-label 本身读得通),只影响语音控制与「标签要对得上」的验收项。
  **注意:Lighthouse 的 a11y 分不算这条**(权重 0、experimental),所以 LH 给 91–100 分并不代表这块没问题。
- **建议谁来修**:各页归属窗口(history/log/session → W2,badges/stats → W3,videos → T1,calendar → T2);建议主控合成一轮,别分散成 6 次返工。

### P4 · 低 — `/stats` 热力图 63 个「空白日」格子的 `aria-label` 实际无效

- **现象**:axe `aria-prohibited-attr` × 63。`src/features/charts/Heatmap.tsx:116` 无条件给每个格子写 `aria-label`,
  但 `role="button"` / `tabIndex` 只在 `onPickDay && count > 0` 时才给。空白日的 `<span>` 没有 role,
  `aria-label` 会被读屏忽略 —— 也就是「那天 0 条」的信息读不出来。网格容器本身有汇总 label(「最近 N 周…共 X 条」),所以不是信息全丢。
- **涉及文件**:`src/features/charts/Heatmap.tsx`(第 116 行附近)。
- **复现**:`/stats` + 演示数据,跑 axe,过滤 `aria-prohibited-attr`。
- **严重程度**:低(信息有汇总兜底)。
- **建议谁来修**:W3。

### P5 · 低 — 徽章卡上的 8px 小字对比最低 2.42:1

- **现象**:`/badges` 锁定卡英文名 2.42:1(`#565552` on `#161616`),解锁卡英文名 3.36:1、日期 3.66:1(蓝底 `#b5c0ff`/`#bfc9ff` on `#2b4bff`),橙底 `#602712` on `#ff5a1f` 3.74:1;字号 6pt(8px)。截图确认蓝/橙卡上的小字发糊。
- **涉及文件**:`src/pages/Badges/Badges.module.css` — `.cardEn`、`.cardDate`。
- **复现**:`/badges` + 演示数据。
- **严重程度**:低(装饰性副信息,但 8px + 3.36 在户外光下基本看不清)。
- **建议谁来修**:W3。

### P6 · 低 — `/report/:ym` 缺 landmark(axe `region` × 7)

- **现象**:附加扫的 `/report/2026-12` 报 7 处 `region`(内容不在 landmark 里),其它 10 条路由都没有 —— 说明是这一页漏了 `<main>`。
- **涉及文件**:`src/pages/Report/index.tsx`。
- **严重程度**:低(只影响读屏的「跳到主内容」)。
- **建议谁来修**:W4。

### P7 · 观察 — 难度柱的键盘焦点只靠线宽变化(可能是可接受的设计)

- **现象**:`src/features/charts/GradeBars.module.css:17` `.slot:focus { outline: none }`,焦点态改为 `.slot:focus-visible .rock { stroke-width: 3.5 }`。
  键盘走到难度柱上时**有**反馈,但只是描边从 3 到 3.5,和全站 3px 荧光绿 outline 的规格不一致,弱。
- **建议谁来修**:W3;主控也可以判为「可接受」——它不算「无焦点」。

---

## 2. 可能是误报 / 判定不是问题

- **首页 17 个元素超出视口**:是 marquee 轨道(`_track_` 883px)和装饰 SVG/贴纸,父层 `overflow: hidden`,`documentElement.scrollWidth === clientWidth === 375`。
  **不是**横向溢出。10 条路由的横向溢出全部为 0。
- **`/stats` 20 个 22.6×22.6 的格子**:`Heatmap.tsx` 明确按设计做了「离手指最近的有记录日」命中(`maxDistancePx = 28`,有效点击直径约 56px),
  代码注释和 W2 交接里都写了。如果按 WCAG 2.5.8 的「元素尺寸」严格算,它仍然是小于 44px 的元素 —— **是不是问题请主控定**,我不当缺陷记。
  其余 9 条路由的触摸目标扫描结果:0 个 <44px。
- **Lighthouse a11y 分(95 / 91 / 100)比 axe 结果漂亮**:LH 把 `label-content-name-mismatch` 的权重设为 0,`aria-prohibited-attr` 才计 7 分权重。
  所以 LH 的高分不能替代 axe 结论;`/videos` 的 100 分下面还有 6 处 label 不一致。
- **4.32–4.48 的那几处**(`/` 的 `.reportSub` 4.32、`/stats` 蓝底 4.48/3.98):按 AA 仍是 fail,但肉眼可读,归进 P2 一起处理即可,不必单独立项。
- **`/log` 第 4 个 `input[type=date]` Tab 时没有 outline**:其余 3 个日期框都有 3px 荧光绿 outline,疑似 Chrome 日期输入内部字段接管了焦点。
  没在真机上复核,先记为疑似误报。
- **`aria-prohibited-attr` 只在 `/stats` 出现**,其它页面没有同类问题;`button-name` / `link-name` / `image-alt` / `heading-order` / `duplicate-id` 全部 0 违规 —— 可访问名称这块整体是干净的。
- 控制台:11 条路由**全部干净**,无 error、无 warning(数据:演示数据 + cal-seed multi + 6 条假视频)。
  注意:我用 Playwright 的 `service_workers='block'` 跑 axe 时会多出一条「Service Worker registration blocked by Playwright」,那是工具造成的,已排除。

---

## 3. 性能(目标:性能 ≥85)

Lighthouse 移动端模拟,**构建产物 + 冷缓存 + 空数据**(首访体验;原因见 §4 局限):

| 路由 | 性能 | a11y | FCP | LCP | TBT | CLS | TTI |
|---|---|---|---|---|---|---|---|
| `/` | **98** | 95 | 1.4 s | 1.4 s | 150 ms | 0.023 | 3.5 s |
| `/stats` | **91** | 91 | 1.4 s | 1.4 s | 360 ms | 0.001 | 3.9 s |
| `/videos` | **99** | 100 | 1.4 s | 1.4 s | 110 ms | 0.019 | 4.1 s |

**目标达成(≥85),但最大拖累确实是字体:**

- `public/fonts` 里 **296 个 woff2 / 8.3 MB**,构建后 CSS 里有 **294 条 `@font-face`**(Noto Sans SC 198 片 + ZCOOL 庆科黄油 92 片 + Anton/Space Mono/Bebas/Permanent Marker)。
- 单页实际下载 **26–32 个字体文件 = 0.88–1.18 MB**,占总传输字节 **77–82%**(首页 1434 KiB 里 1181 KiB 是字体)。
- CSS 单文件 **424 KB(127 KB gzip)**,是渲染阻塞资源;LH 报 unused CSS 117 KiB、unused JS 91–95 KiB。
- 主 JS 493 KB(159 KB gzip);`/stats` 的 TBT(360 ms)与主线程活(2.3 s)是三页里最高的,和图表渲染/评分计算对得上,但不是瓶颈。
- 带演示数据 + 4× CPU 降速复测长任务:首页 0 个、`/stats` 2 个(阻塞约 44 ms)、`/videos` 0 个 —— 数据量不是问题,加载才是。

**要不要动字体 subset,请主控决定**(本窗口没动):现在的分数是达标的,但 8.3 MB 静态资源 + 294 条 `@font-face` 是长期成本,
尤其 ZCOOL 92 片、Noto 198 片,如果只保留常用字重/常用字表还能再砍一截。这也会影响 T4 的 token 工作。

---

## 4. 局限(这些没测,别当成「没问题」)

- 只测 **375×812**;390×844、真机(iPhone Safari / Android Chrome)、横屏、PWA 安装态未测。
- LH 只跑了**空数据**:演示数据要写 `localStorage`/IndexedDB,而 LH 默认会清storage;
  为了不让「预热缓存」把性能分刷高,我选择冷缓存 + 空数据(这也正是真实首访的状态)。
  带数据时的主要开销我另用长任务测了(见 §3),但不是 LH 口径。
- 只覆盖**首屏路由**:Sheet / VideoViewer / Toast / ConfirmDialog / 海报逐页翻页、滚动到底、完整键盘流程、
  `prefers-reduced-motion` 分支都没扫。
- axe 用默认全规则集 + WCAG AA 阈值(小字 4.5 / 大字 3.0);4.5 附近的数值有 ±0.05 的判定噪声。
- 视觉意图靠截图判断(我只截了 `/calendar`、`/badges`、`/stats` 三张,按「截图克制」);凡是我判断「设计上可能有意」的,都放进了 §2。
- 假视频数据是我造的 Blob,相册页只验了列表形态,`VideoViewer` 播放路径没测。

---

## 5. 需要主控拍板的四件事

1. **muted 色档位**:要不要在 `tokens.css` 加 `--c-muted-1/2`(会动冻结文件)。定了以后 P1/P2/P5 可以一次性收口,否则各页继续各写各的 rgba。
2. **热力格子尺寸**:接受「22.6px 元素 + 28px 最近命中」,还是要求真做到 44px(后者要改图表布局)。
3. **字体 subset 要不要排期**:现在达标,但 8.3 MB 字体是最大的一块成本。
4. **P3 的 70 处 label 不一致**:统一开一轮,还是随各页窗口下一次返工顺手改。

修完之后如果要复验,§0 的命令可以直接重跑;`/tmp/audit` 里的脚本在本次会话内还在,但我没有入库。

---

## 6. 派工结果(主控 2026-12-05 决定)

| 条目 | 归属 | 备注 |
|---|---|---|
| P1 日历未来日期 1.83:1 | **T2**(`sendit-52`) | 主控指定优先修,不等 token |
| P2 次级文字对比(含 `/insights` 页脚 3.18) | 主控定 `tokens.css` 档位 → **T4** 统一替换 | 档位没定之前各页窗口不要各自动手,免得返工 |
| P3 `aria-label` 不含可见文字 70 处 | 按页面:W2(history/session)、W3(badges/stats)、T1(videos)、T2(calendar) | 建议主控合成一轮派发 |
| P4 热力图空日期 `aria-label` | **W3** | |
| P5 徽章 8px 小字对比 | **W3** | |
| P6 `/report/:ym` 缺 landmark | **W4** | |
| P7 难度柱焦点弱 | **W3** | 主控可判「可接受」 |
| 性能(字体 subset) | 尚未排期 | 待主控决定 |
| 热力格子 44px 争议 | 尚未决定 | 待主控决定 |

本窗口(评分窗口 `sendit-6b`)名下只有 `/insights` 页脚一处对比度问题,按「T3 只读不改代码」的约束本轮没动,随 P2 的 token 一起做。

### 6.1 P2 的 token 已定(主控 2026-12-06,提交见 git log)

`src/styles/tokens.css` 新增两档实色次级文字,`--c-grey` **不动**(它被用了 58 次,改它会一次牵动整站视觉层级):

| token | 用在 | 值 | 对比度 |
|---|---|---|---|
| `--c-mute-on-dark` | 深底(`--c-ink` / `--c-black`)上的次级文字 | `#9a968b` | 6.13:1(ink) |
| `--c-mute-on-light` | 纸白 / 白底上的次级文字 | `#5e5c57` | 5.76:1(paper)/ 6.68:1(white) |

替换规则(交给 T4):
- 深底上 alpha 0.4–0.45 的纸白半透明文字 → `--c-mute-on-dark`;浅底上 alpha 0.5–0.55 的黑半透明文字 → `--c-mute-on-light`。
- alpha < 0.3 的多半是装饰/禁用态,逐处判断,不一刀切。
- 彩色底(蓝、橙)上的 8px 小字(P5)是字号问题,不是灰档问题,单独处理。
- 浅底上的 `var(--c-grey)` 只有 3.14:1,落在纸白卡片里的要换成 `--c-mute-on-light`(Log、SessionDetail、EndSummary、Calendar/SetSheet 等,替换时逐处核对背景)。
- 实测范围(半透明文字色):深底 47 处里 11 处不达标;浅底 32 处里 22 处不达标;集中在 Calendar(15)、Home(5)、Settings(4)。
- 禁止在已半透明的文字上再叠 `opacity`(P1 的根因),已写进 `docs/QUALITY.md` §4。


---

## 7. 收尾复验(2026-12-06,基线 `origin/v2-dev` @ `4735052`)

P1–P7 全部落地后,按 §0 的方法在**合并后的 `v2-dev`** 上从头跑了一遍。结论:**这一轮体检的问题全部收口,没有再发现需要修的缺陷**;只剩两件待主控决定/派工的小事(见 §7.3)。

### 7.1 axe(375×812,演示数据 + `__calSeed('multi')` + 6 条假视频)

| 范围 | 结果 |
|---|---|
| 9 条主路由 + `/calendar` + `/report/2026-12` | **全量规则 0 违规**(`color-contrast` / `label-content-name-mismatch` / `aria-prohibited-attr` / `region` 全为 0) |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | 0 |
| 横向溢出 | 11 条路由全部 **0px** |
| 控制台 error / warning | 全部干净 |

### 7.2 Lighthouse 移动端(构建产物、冷缓存、空数据)

| 路由 | 性能 | a11y | FCP | LCP | TBT | CLS | 总量 | 字体 |
|---|---|---|---|---|---|---|---|---|
| `/` | 99 | 100 | 1.4 s | 1.4 s | 120 ms | 0.004 | 940 KiB | 20 个 / 658 KB |
| `/stats` | 99 | 100 | 1.4 s | 1.4 s | 90 ms | 0.001 | 862 KiB | 19 个 / 579 KB |
| `/videos` | 99 | 100 | 1.4 s | 1.4 s | 110 ms | 0.039 | 1,144 KiB | 26 个 / 862 KB |

对比 §3 体检时(98 / 91 / 99,a11y 95 / 91 / 100,首页 1434 KiB、32 个字体 1181 KB):**性能与 a11y 都上升,首屏字节降了约三分之一**。字体仍是最大一块(占总量 62–75%),但已经从"最大变数"退到可控范围;`public/fonts` 本身没动(296 个 woff2 / 8.3 MB),每页实际拉取量随页面文案变化浮动。

### 7.3 复验时点的待办

1. ~~**`/session/:id` 的「全部视频 →」入口只有 52×14**~~ —— **已修**:`fab4801` 合入后实测 **68×44**,
   字号/行高未变(见 `docs/handoff/v2-video-link-hit.md`);该页现在 0 个 <44px 的可点元素。
2. **`/stats` 热力格子 23×23 要不要真做 44px**:现状是「最小元素 23px + 28px 最近命中(有效直径约 56px)」,见 §2 判为「可能是误报」;维持现状还是重做图表布局,仍待主控拍板。
   - 另有一处边界:`/` 的「设置 →」40×44(高度够、宽度差 4px),判为可接受。

### 7.4 过程中的一次事故(与本报告条目无关,但影响过复验基线)

`feat/v2-contrast` 合并时整份取了 `--theirs`,把 V3 的新首页样式表覆盖回旧版 644 行,`3644b7c` 已修复。**教训**:合并冲突里对整文件取 `--theirs` 会把对方的新版本一起吞掉;以后冲突应按 hunk 解决,或合并后对改动文件做一次 `git diff` 复核。复验时如果看到与报告不符的视觉/对比度结论,先确认基线有没有被旧文件覆盖。

### 7.5 第二次全量复验(2026-12-06,基线 `origin/v2-dev` @ `fab4801`)

在 §7.3 第 1 条修完之后又整轮跑了一次,方法同 §0。**结论:无新问题,可访问性与性能仍全在目标线以上。**

**axe / 溢出 / 控制台**(375×812,演示数据 + `__calSeed('multi')` + 6 条假视频)

| 范围 | 结果 |
|---|---|
| 9 条主路由 + `/calendar` + `/report/2026-12` | **全量规则 0 违规** |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | 0 |
| 横向溢出 | 11 条路由全部 0px |
| 控制台 error / warning | 全部干净 |

**Lighthouse 移动端**(构建产物、冷缓存、空数据;三次跑同一构建)

| 路由 | 性能 | a11y | FCP | LCP | TBT | CLS | 总量 | 字体 |
|---|---|---|---|---|---|---|---|---|
| `/` | 98 | 100 | 1.4 s | 1.4 s | 140 ms | 0.006 | 940 KiB | 20 个 / 658 KB |
| `/stats` | 100 | 100 | 1.4 s | 1.4 s | 90 ms | 0.001 | 862 KiB | 19 个 / 579 KB |
| `/videos` | 98 | 100 | 1.4 s | 1.4 s | 160 ms | 0.011 | 1,144 KiB | 26 个 / 862 KB |

与 §7.2 的 99 / 99 / 99 相比差 1–2 分,属于 LH 的正常抖动(TBT 在 90–160 ms 之间浮动);**性能稳定在 98–100,远高于 85 的门槛**,a11y 三页均 100。字节与字体量与上次一致,说明没有新增负担。

**触摸目标**:`/session/:id` 已从 52×14 修到 **68×44**,该页 0 个 <44px;`/` 只剩「设置 →」40×44(边界);`/stats` 热力格子 21 个 23×23 仍待拍板(§7.3 第 2 条)。

**视觉**:8 个主页面 + 日历 375×812 截图并排复核,版式 / 层级 / 对比度无异常,未发现破版。

### 7.6 第三次全量复验(2026-12-06,基线 `origin/v2-dev` @ `c5495e6`)

热力格子 44px(§7.3 第 2 条)落地后再跑一轮,方法同 §0。

**axe / 溢出 / 控制台**:11 条路由(含 `/calendar`、`/report/2026-12`)**全量规则 0 违规**;4 个交互态 0;横向溢出全 0;控制台干净;`tsc` / `build` / `npm test` 337 全绿。

**触摸目标(全部 ≥44px 了)**:`/stats` 由 21 个 23×23 → **0 个 <44px**(格子 44×44、横向滚动);`/session/:id` 0;`/videos` 0;`/calendar` 0。只剩 `/` 的「设置 →」40×44(高度够,宽度差 4px),判为可接受。**§7.3 的两条待办至此都清了。**

**Lighthouse 移动端**:`/` 100、`/stats` 97、`/videos` **72(不稳,见下)**;a11y 三页均 100。

**`/videos` 的性能分在两档之间跳,是测量口径问题,不是回归:**

- 同一构建连跑 4 次:`99 / 75 / 99 / 72`,对应的 LCP 是 `1.4 s` 与 `7.2 s`。
- LH 报的 LCP 元素是**空态的 `<h2>`「一段视频都没有」**,而它的 `lcp-breakdown` 里 `elementRenderDelay` 只有 455 ms,和自己报的 7.2 s 对不上。
- 用 Playwright 直接在 Chromium 里测(4× CPU 降速,SW 开 / 关各 3 次):**LCP 稳定在 0.46–0.53 s,每次只有 1 个 LCP entry**。
- `src/pages/Videos` 自 §7.2 那次 98–99 分之后**没有任何改动**(`git log -- src/pages/Videos` 可查)。

判断:相册页在「翻相册中…」→ 空态之间会替换一次 DOM,被替换掉的首屏元素会让 LH 丢掉早期 LCP 候选、改算到很晚那次绘制上;真实浏览器里首屏 0.5 s 就位。**建议先不动**;如果验收卡这条分,可在相册页做一处稳定化(首屏 LCP 元素在两次渲染之间保持不变,或把空态并进首屏),让 LH 稳定收敛到 98–100。

**视觉**:44px 热力图与星期标签在合并后的版本里正常(`/tmp/audit/chk4-stats.png`);其余页面与 §7.5 一致。

### 7.7 第四次全量复验(2026-12-06,基线 `origin/v2-dev` @ `601af5e`)

**a11y / 触摸 / 溢出 / 控制台:全清,且比上一轮更进一步。**

- 11 条路由(含 `/calendar`、`/report/2026-12`)**axe 全量规则 0 违规**;4 个交互态 0;横向溢出全 0;控制台干净。
- **触摸目标:11 条路由全部 0 个 <44px** —— §7.5/§7.6 里剩下的 `/` 「设置 →」40×44 也被视觉窗口修掉了,这是第一次全站零违规。

**Lighthouse**:`/` 97、`/stats` 99、`/videos` 99 与 94(跑两次),a11y 三页均 100,LCP 都是 1.4 s。
§7.6 记录的 `/videos` 7.2 s LCP 抖动**本轮没有复现**,只剩 TBT 的正常波动(70 / 300 ms)。

**新发现:构建开始出现 chunk 体积警告(违反 QUALITY §4「build 无 warning」)**

```
dist/assets/index-B4eyJAU8.js  500.33 kB │ gzip: 162.04 kB
(!) Some chunks are larger than 500 kB after minification.
```

主包刚好越过 Vite 的 500 kB 阈值(上一轮 499.97 kB,再上一轮 496.10 kB),原因是路由表除 `/dev/ui` 外全是同步 import,最近几轮合并把包推过了线。
**建议由主控/外壳窗口处理**:要么做路由级 code splitting(改 `routes.tsx`,还能顺带降 TBT),要么显式设置 `build.chunkSizeWarningLimit` 并在配置里写清理由。本报告只记录,不改。

**其余**:`tsc` 干净、`npm test` 342 全绿;首页 / 设置 / 徽章 / 历史截图版式正常(`/tmp/audit/x5-sheet.png`)。

### 7.8 第五次全量复验(2026-12-06,基线 `origin/v2-dev` @ `cfc8897`)

§7.7 的构建 chunk 警告已由 `341d64e` 修掉(html-to-image 改成动态 import,主包 500.33 → 489.47 kB),之后再跑一遍。

| 检查 | 结果 |
|---|---|
| axe(11 条路由,含 `/calendar`、`/report/2026-12`) | **全量规则 0 违规** |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | 0 |
| 横向溢出 | 11 条路由全 0 |
| 触摸目标 <44px | **11 条路由全 0** |
| 控制台 error / warning | 全干净 |
| 构建 | **无 warning**,主包 `index-CGwylxfe.js` 489.47 kB(gzip 157.54) |
| `tsc` / `npm test` | 干净 / **345 全绿** |

**Lighthouse**:`/` 97、`/stats` 99、`/videos` 93(TBT 320 ms 抖动;同构建前两轮是 99 / 100),a11y 三页均 100,LCP 全 1.4 s。§7.6 记录的 `/videos` 7.2 s LCP 抖动本轮仍未出现。

**说明**:本轮产物哈希(`index-CGwylxfe.js` / `index-Br8MO9bS.css`)与 §7.7 所在提交完全一致 —— `341d64e` 之后 `v2-dev` 只多了文档提交,代码未变;这次复验的价值在于确认「文档 / 合并没有夹带代码改动」。

**至此体检报告的全部条目(P1–P7 + 构建警告)都已闭环**,主线状态:**构建无 warning、axe 全清、Lighthouse 性能 97–99 / a11y 100、触摸目标全部 ≥44px**。

### 7.9 第六次全量复验(2026-12-06,基线 `origin/v2-dev` @ `ceab7ba`)

| 检查 | 结果 |
|---|---|
| axe(11 条路由,含 `/calendar`、`/report/2026-12`) | **全量规则 0 违规** |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | 0 |
| 横向溢出 | 11 条路由全 0 |
| 触摸目标 <44px | **11 条路由全 0** |
| 控制台 error / warning | 全干净 |
| 构建 | **无 warning**,主包 `index-CGwylxfe.js` 489.47 kB(gzip 157.54) |
| `tsc` / `npm test` | 干净 / **345 全绿** |

**Lighthouse**:`/` 98、`/stats` 99、`/videos` 98,a11y 三页均 100,LCP 全 1.4 s,TBT 140–150 ms(§7.8 那次 `/videos` 的 320 ms 确认为抖动)。

**说明**:产物哈希与 §7.7/§7.8 完全一致 —— 自 `341d64e` 起 `v2-dev` 只有文档提交,代码未变。
**建议**:§7.5–§7.9 已经连续几次在「只有文档提交」的基线上重复出同一组结论。之后不必每次文档提交都跑全量复验,
**改成「有代码合入后再跑」**,把 §0 的命令留给那天;文档提交只要确认构建无 warning 即可。

### 7.10 第七次全量复验(2026-12-08,基线 `origin/v2-dev` @ `534632f`)

§7.9 的建议这次正好用上:**基线里有真代码改动**,不是文档提交。
`534632f` 合入了 R3-E(`c1ca1e6` 未知路径中文兜底页 + 运行时错误兜底),主包因此变大,所以按约定重跑全量。

| 检查 | 结果 |
|---|---|
| axe(**12 条路由**,新增 `/no-such-page`) | **全量规则 0 违规** |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | 0 |
| 横向溢出 | 12 条路由全 0 |
| 触摸目标 <44px | **12 条路由全 0** |
| 控制台 error / warning | 全干净 |
| 构建 | **无 warning**,主包 `index-DSM9RwYk.js` **497.87 kB**(gzip 160.60),CSS 441.58 kB |
| `tsc` / `npm test` | 干净 / **357 全绿**(17 文件) |

**Lighthouse**:`/` 98、`/stats` 100、`/videos` 98,a11y 三页均 100,best-practices 三页均 100,LCP 全 1.4 s,CLS ≤0.02,TBT 70–170 ms。

**新路由 `/no-such-page`**:标题「墙上没这条线」正常渲染,axe 0、无溢出、无触摸问题、控制台无报错 —— R3-E 的兜底页本身没有引入新问题。

**一个要盯的点(本轮新出现)**:主包 **497.87 kB,离 Vite 的 500 kB 警告线只剩 2.13 kB**。
§7.8 修 chunk 警告时是 489.47 kB,R3-E 吃掉了约 8.4 kB 余量。下次再往首屏加东西就会重新报警。
建议提前规划:把 `/insights` 或 `/badges` 里较重的图表再拆一层,别等警告回来才处理。

**测量噪声说明**:本轮 `/` 首次跑出 perf 81(TBT 760 ms),同构建连跑三次 TBT 为 110 / 650 / 270 ms、LCP 始终 1.4 s,
当时本机 load average 6.4(多个并行 worktree 的 preview 服务在跑)。判定为宿主负载抖动,不是回归;负载降下来后重跑即回到 98。
以后看到 TBT 单项飙高、LCP 不动,先看 `uptime` 再下结论。

### 7.11 第八次全量复验(2026-12-10,基线 `origin/v2-dev` @ `e2e47b8`)

**这一轮不是例行复验 —— V6「香蕉攀岩 × Apple Craft」全站重构(166 文件、+22439/−9572)带回了可访问性回归。**
§7.5–§7.10 连续六轮全清的记录到此中断。

| 检查 | 结果 |
|---|---|
| `tsc --noEmit` | 干净 |
| `npm run build` | **无 warning**,主包 `index-7N7pHXj6.js` **454.52 kB**(gzip 145.25),CSS `index-CVCAn_zM.css` **149.46 kB** |
| `npm test` | **24 文件 / 494 用例全过** |
| axe(**14 条路由**,新增 `/community`) | ❌ **14 条全有违规** |
| 横向溢出 | 14 条路由全 0 |
| 触摸目标 <44px | **14 条路由全 0** |
| 控制台 error / warning | 全干净 |

覆盖路由:`/` `/history` `/log` `/stats` `/community` `/badges` `/me` `/videos` `/insights` `/settings` `/calendar` `/session/:id` `/report/:ym` `/no-such-page`。

#### 7.11.1 确认是问题

**① `label-content-name-mismatch` ×1 —— 14 条路由全中(全局单点)**

- **现象**:底部导航中间那颗按钮,可见文字是「攀爬」,`aria-label` 是「记录一条线路」,两者不匹配。
- **涉及文件**:`src/layout/BottomNav.tsx:92` —— `aria-label={hasActive ? '记录中 · 进行中' : '记录一条线路'}`,可见文字在 `s.centerLabel`。
- **复现**:任意路由,axe 报 `._centerSlot_b8k9f_86`。
- **严重程度**:中。读屏用户听到的名字和看到的字对不上(WCAG 2.5.3)。
- **建议谁来修**:前端窗口。**改一处,14 条路由全清** —— 把可见文字并进 label,例如 `aria-label="攀爬 · 记录一条线路"`。
  注意「记录中」态反而没问题(可见「记录中」包含在「记录中 · 进行中」里),别一起改坏。

**② `color-contrast` 59 处 —— 7 条路由,根因是换色板**

| 路由 | 处数 | 典型元素 | 前景 / 背景 | 比值 |
|---|---|---|---|---|
| `/calendar` | **27** | 未来日期 `.num` | `#a6a6aa` / `#ffffff` | **2.42** |
| `/session/:id` | 13 | `.time`、`.hint`、`.allLink` | `#8c8c94` / `#ffffff`;`#007aff` / `#ffffff` | 3.33;4.01 |
| `/videos` | 8 | `.monthMeta`、`.size` | `#8c8c94` / `#f5f4f0`、`#ffffff` | 3.03、3.33 |
| `/badges` | 7 | `.stickerNo`、`.rarityTag`、`.stickerProgress` | `#8f8e8c`、`#8c8c94` / `#fbfaf8`、`#edeceb` | 2.82–3.19 |
| `/stats` | 2 | `.hint`、`.footnote` | `#8c8c94` / `#ffffff`、`#f5f4f0` | 3.33、3.03 |
| `/log` | 1 | 场次链接 | `#007aff` / `#f5f4f0` | 3.64 |
| `/insights` | 1 | `.footNote` | `#8c8c94` / `#f5f4f0` | 3.03 |

- **根因(两个 token,`src/styles/tokens.css`)**:
  - `--text-3: #8c8c94` —— 注释写着「严格 WCAG AA/AAA」,但它在白底只有 **3.33:1**、在 `#f5f4f0` 上 **3.03:1**;小字 AA 要 4.5。`--c-grey` 也是同一个值。
  - `--data: #007aff` —— 当**链接文字**用时 3.64–4.01,不够 4.5。当图表填充色没问题,当文字色不行。
- **`/calendar` 的 27 处是老问题复发**:`src/pages/Calendar/MonthGrid.module.css:84` 的 `.future .num { opacity: 0.56 }` 叠在 `--text-3` 上,
  算出 `#a6a6aa` = **2.42:1** —— 和 §1 的 P1 一模一样的写法,未来日期又变成看不清了。
- **严重程度**:中高。`/calendar` 的未来日期是用户规划要用的那一半,2.42:1 肉眼基本读不出。
- **建议谁来修**:前端窗口。顺序:**`--text-3` 提深到 ≥4.5:1 → `/calendar` 的 opacity → `--data` 当文字用时换深一档**。
  改 token 能一次清掉 59 处里的绝大多数,比逐页改样式划算。

#### 7.11.2 性能:大幅改善,§7.10 的待拍板问题自愈

| 路由 | perf | LCP |
|---|---|---|
| `/` `/no-such-page` | 99 | **0.9 s** |
| `/stats` `/videos` | 87–91 | 0.9 s / 2.4 s |
| `/me` `/badges` `/insights` `/settings` `/calendar` `/community` | 95–97 | 2.3–2.5 s |

LCP 从 V4 的「同步 1.4 s / 懒加载 4–7 s」变成「**0.9 s / 2.4 s**」——主包 497.87 → 454.52 kB、CSS 441.58 → 149.46 kB,
懒加载的代价跟着降下来了。**§7.10 里那个「4 条懒加载路由低于 85」的问题不再成立,不需要再拍板。**

`/stats` 本轮跑出 87(TBT 520 ms),同构建前一轮是 99;当时 load average 10.8,判定为负载抖动。

#### 7.11.3 Lighthouse 的 a11y 分会骗人

LH 报 a11y 95–100,但 axe 在演示数据下抓到 59 处对比度问题。两个原因:

1. **LH 跑的是空数据**,大部分对比度问题(场次时间、视频大小、徽章进度)在空状态下根本不渲染;
2. **`label-content-name-mismatch` 在 LH 的 a11y 类别里权重是 0**,抓到了也不扣分。

**结论:可访问性以「axe + 演示数据」为准,LH 的 a11y 分只能当参考。**

#### 7.11.4 建议派单顺序

1. `BottomNav` 的 `aria-label`(一处改 14 条路由)
2. `--text-3` 提深到 ≥4.5:1(一次清掉大部分对比度问题)
3. `/calendar` 未来日期的 `opacity: 0.56`
4. `--data` 当文字用时换深一档

修完这四条,再跑一次 §0 的全量复验即可。
