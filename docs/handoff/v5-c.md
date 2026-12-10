# V5-C 交接文档 · 数据 / 分析 / 徽章列表 / 视频相册

- **分支**：`feat/v5-data`（基于 `fe6a708`）
- **范围**：`src/pages/Stats/`、`src/pages/Insights/`、`src/pages/Badges/`、`src/pages/Videos/`、`src/features/charts/`、`src/features/insights/`、`src/features/video/`、`src/features/badges/BadgeIcon.tsx`（仅核验，未改契约）
- **状态**：所有静态门禁、`token-lint`、Playwright 多视口多状态实测全部通过

---

## 1. 做了什么

按 `docs/briefs/V5-redesign.md`（§2、§3、§4.1、§4.3、§5）完成四个日常页及配套特性组件的 V5 暗色精修与语义 Token 全量迁移：

1. **全量 V5 语义 Token 迁移（276 → 0 违规）**
   - 将负责目录下全部 16 个 CSS 文件及 TSX 内联 SVG/样式中的旧 `--c-*`、手写 hex、`rgba()` 全部替换为 V5 语义层 token（`--surface-0/1/2/sunken/paper`、`--text-1/2`、`--text-on-paper-1/2`、`--accent`、`--send`、`--flash`、`--flash-on-paper`、`--data`、`--danger`、`--line*`、`--r-*`、`--dur*`、`--ease`）。
   - 所有 ZCOOL 黄油体（`--f-cn-display`）均显式保持 `font-weight: 400`。
   - 清理次级文字的 `opacity` 叠加，全部改用实色 `--text-2` / `--text-on-paper-2`，保证深底/纸白底小字对比度均 ≥ 4.5:1。

2. **遵循 §2.4 装饰规则（日常页克制）**
   - 四个页面与对应组件全部移除 `Sticker`、`Tape`、`Marquee`、手写体（`--f-hand`）、撕纸锯齿（`clip-path` 锯齿）与卡片歪斜旋转（`rotate`）。
   - 统一采用 V5-0 基础组件：`PageHeader`、`SectionHeader`、`Card`（`raised` / `paper`，每屏最多 1 张 `paper` 焦点卡）、`StatTile`、`EmptyState`、`Disclosure`、`Chip`、`ListRow`、`Button`、`Sheet`（`surface="dark"`）。

3. **四页改造要点**
   - **数据（`src/pages/Stats/` + `src/features/charts/`）**：
     - 保留三层结构：第一层 4 格 `StatTile`（攀岩次数 / 完攀率 / 最高完攀 / FLASH）+ 本月对比 + 单张 `paper` 焦点卡「本月战报」；第二层「难度分布」（`GradeBars` 保留岩点攀爬柱形态与 44px 触摸命中区）；第三层「月度趋势」（`TrendChart` + 6/12 月 `Chip` 切换）。
     - 去掉原有两层嵌套折叠，改用两个顶层 `Disclosure` 默认收起「长期成长曲线」（`GrowthLine`，移除倾斜 `PB!` 贴纸改为平正语义标签）与「出勤热力日历」（`Heatmap` 保留岩点形态，5 档热力色改为纯语义阶梯 `--surface-2` → `--line-strong` → `--text-2` → `--surface-paper` → `--flash`，并附周连击条）。
     - 空态迁移至 `EmptyState`，保留「去记录」与「载入演示数据」；同日多场选择弹窗迁移至暗色 `Sheet` + `ListRow`。
   - **分析（`src/pages/Insights/` + `src/features/insights/`）**：
     - `RatingBoard` 去掉胶带、贴纸、底部撕纸锯齿与倾斜，改为干净的 `Card variant="paper"` 焦点卡；`RatingTrend` 改用高对比度语义色与非手写空态。
     - `CoachNote` 与 `GymFeelCard` 去掉胶带与倾斜，改用 `--surface-1` 普通卡；`CoachNote` 增加左侧 4px 语义色条 + 高对比度语义标签（留意 `--flash`/`--on-danger` 6.06:1、不错 `--send`/`--on-accent` 14.9:1、观察 `--surface-2`/`--text-1` 12.5:1），「查看依据」改用平滑 CSS Grid 折叠。
     - 完整保留三条红线文案（只看记录数据、叫「表现评分」、样本不足诚实不打分）与空态 `EmptyState`。
   - **徽章（`src/pages/Badges/`）**：
     - 已解锁卡片保持 `--surface-paper` 纸白底 + 稀有（`--data`）/ 史诗（`--flash`）圆形图标档位色，未解锁卡片使用 `--surface-1` + 进度条；解锁/未解锁平均亮度差实测 `0.821`（远高于 0.15 门槛）。
     - 移除手写 Portal 弹窗，改为标准 `Sheet surface="dark"`，保留开发期解锁动效预览入口（未改动 `BadgeUnlock.*`）。
   - **视频相册（`src/pages/Videos/` + `src/features/video/`）**：
     - 拍立得卡片去掉胶带、旋转与粗黑硬投影，统一进 `--surface-1` 卡片体系；空态迁移至 `EmptyState`（去掉 `Sticker`/`Marquee`/倾斜岩点，且空态隐藏顶栏重复主按钮）；保留加载态、存储用量与空间预警条、元数据失败重试、播放与导入入口。
     - `AddVideoSheet` 迁移至标准 `Sheet surface="dark"`；`SessionFilmStrip` 去掉倾斜并迁移至 `--surface-1`；`VideoViewer` 及其「本场分析」抽屉全部切换至语义暗色表面并保证 375×667 不溢出。

---

## 2. 对外暴露的组件 / 函数与 Props

保持全部既有导出名与核心 Props 向后兼容，新增 1 个可选无障碍属性：

| 组件 | 路径 | 关键 Props 变化 |
|---|---|---|
| `Heatmap` | `src/features/charts/Heatmap.tsx` | 新增可选 `interactive?: boolean`（默认 `true`），用于折叠态下避免 `aria-hidden` 容器内出现可聚焦节点 |
| `GradeBars` / `TrendChart` / `GrowthLine` / `ChartEmpty` | `src/features/charts/*` | Props 接口不变；默认色值更新为 V5 语义 token |
| `RatingBoard` / `RatingTrend` / `CoachNote` / `GymFeelCard` | `src/features/insights/*` | Props 接口不变（`CoachNote.index` 保留兼容） |
| `AddVideoSheet` / `SessionFilmStrip` / `VideoViewer` | `src/features/video/*` | Props 接口不变；`AddVideoSheet` 内部切换为 `ui/Sheet` (`surface="dark"`) |
| `BadgeIcon` | `src/features/badges/BadgeIcon.tsx` | 经核验已纯用 `currentColor` 与 `--f-display`，无变更 |

---

## 3. 自测记录

### 3.1 静态门禁与构建体积

```text
$ node docs/tools/token-lint.mjs src/pages/Stats src/pages/Insights src/pages/Badges src/pages/Videos src/features/charts src/features/insights src/features/video
token-lint PASS: 扫描 16 个 CSS 文件，0 处违规。

$ npx tsc --noEmit     -> 0 错误
$ npm test             -> 19 test files, 392 tests passed (基线 392)
$ npm run build        -> 0 warning
```

构建产物对比（主包与独立懒加载 chunk 均显著瘦身，未发生回流）：

| 产物 | 改造前 | 改造后 | 变化 |
|---|---:|---:|---:|
| 主包 `dist/assets/index-*.js` | `475.94 kB` | **`470.90 kB`** | `-5.04 kB`（≤ 480 kB 门槛） |
| 主 CSS `dist/assets/index-*.css` | `433.61 kB` | **`430.54 kB`** | `-3.07 kB` |
| 懒加载 `Badges-*.js` / `.css` | `6.03 kB` / `6.95 kB` | **`5.50 kB`** / **`5.93 kB`** | 保持独立 chunk |
| 懒加载 `Insights-*.js` / `.css` | `12.19 kB` / `10.81 kB` | **`10.86 kB`** / **`8.13 kB`** | 保持独立 chunk |

### 3.2 Playwright 实机视口自测（端口 5223，截图存于 `/tmp/v5-c-shots/`）

覆盖 **4 页面 × 4 数据态（`demo` / `empty` / `extreme`[V12 + 100+条 + 超长馆名/线名 + 同日多场 + 模拟视频] / `thin`[1 条 V12]）× 2 视口（`375×812` & `390×844`）+ `375×667` 弹层/查看器实测**，共 **28 组页面检查 + 4 组小屏 Sheet/Overlay 检查**，产出 **38 张截图**：

- **通用门禁**：28/28 组检查 **0 横向溢出**（`scrollWidth === innerWidth`）、**0 触摸目标 <44px**、**0 对比度违规**（小字 ≥4.5:1 / 大字 ≥3:1）、**0 `aria-hidden` 内部可聚焦元素**、**0 console error**、**0 console warning**。
- **首屏荧光绿占比（`375×812` 内容区）**：
  - `/stats`：`0.56%`（≤10%）；纸白焦点卡 `1` 张；首屏 6 段内容占比 `[15.4%, 66.9%, 68.3%, 62.5%, 63.3%, 91.9%]`，无空白洞。
  - `/insights`：`0.01%`（≤10%）；纸白焦点卡 `1` 张；首屏 6 段内容占比 `[15.8%, 64.6%, 85.9%, 47.2%, 90.0%, 83.9%]`。
  - `/badges`：`0.00%`（≤10%）；已解锁 12 / 未解锁 2，平均亮度差 `0.821`（≥0.15），图标档位色 3 种（透明 / `#2B4BFF` / `#FF5A1F`，≥2）。
  - `/videos`：`5.62%`（空态仅留 `EmptyState` 单主按钮，≤10%）。
- **`Disclosure` 展开收起稳定性（`/stats` `375×812`）**：
  - 「长期成长曲线」：`aria-expanded` `false -> true -> false`，面板高度 `0 -> 222.1px -> 0`，按钮 Y 坐标 `519.4 -> 519.4 -> 519.4`、`scrollY` `612 -> 612 -> 612`（0 跳动）。
  - 「出勤热力日历」：`aria-expanded` `false -> true -> false`，面板高度 `0 -> 496.4px -> 0`，按钮 Y 坐标 `585.4 -> 585.4 -> 585.4`、`scrollY` `612 -> 612 -> 612`（0 跳动）。
- **`375×667` 小屏 Sheet / Viewer 检查**：
  - `badges-sheet-375x667.png`、`videos-add-sheet-375x667.png`、`videos-viewer-375x667.png`、`videos-viewer-analysis-375x667.png`：均 `dialogOverflow: []`、`touchBad: []`。

**自测截图清单（`/tmp/v5-c-shots/`，共 38 张）**：
- Stats：`stats-{demo,empty,extreme,thin}-375x812.png`、`stats-demo-375x812-fold.png`、`stats-demo-expanded-375x812.png`、`stats-{demo,empty,extreme}-390x844.png`
- Insights：`insights-{demo,empty,extreme,thin}-375x812.png`、`insights-demo-375x812-fold.png`、`insights-demo-expanded-375x812.png`、`insights-{demo,empty,extreme}-390x844.png`
- Badges：`badges-{demo,empty,extreme,thin}-375x812.png`、`badges-demo-375x812-fold.png`、`badges-{demo,empty,extreme}-390x844.png`、`badges-sheet-375x667.png`
- Videos：`videos-{demo,empty,extreme,thin}-375x812.png`、`videos-demo-375x812-fold.png`、`videos-{demo,empty,extreme}-390x844.png`、`videos-add-sheet-375x667.png`、`videos-viewer-375x667.png`、`videos-viewer-analysis-375x667.png`

### 3.3 自测中发现并修复的问题

1. **热力日历在折叠 `Disclosure` 内的焦点无障碍隐患**：`Disclosure` 关闭态会给面板设置 `aria-hidden="true"`，若 `Heatmap` 仍为日期格输出 `tabIndex={0}`，会导致读屏/键盘聚焦到隐藏节点。给 `Heatmap` 增加 `interactive` prop 并与 `Disclosure` 的 `open` 状态同步后，`hiddenFocus` 归零且展开收起高度过渡保持平滑。
2. **视频相册空态出现两个荧光绿主按钮**：初版在 `PageHeader` 的 `action` 与 `EmptyState` 里同时渲染了 `Button variant="primary"`，导致空态荧光绿占比偏高（6.79%）且视觉主焦点分散。改为仅在 `total > 0` 时展示页头「添加视频」按钮，空态保留唯一主按钮「添加第一段」，荧光绿占比降至 5.62% 且焦点清晰。
3. **`RatingTrend` 在纸白焦点卡上的线条对比度**：旧版默认使用荧光绿折线画在纸白底上对比度偏低，改为 `var(--text-on-paper-1)` 墨黑折线 + 末点荧光绿实心描边圆点，在纸白卡上清晰锐利。

---

## 4. 契约缺口

- 无数据模型、Store、路由或 V5-0 基础组件契约缺口（现有 `PageHeader`、`SectionHeader`、`Card`、`StatTile`、`EmptyState`、`Disclosure`、`Chip`、`ListRow`、`Sheet`、`Button` 完整覆盖需求）。

---

## 5. 已知问题

- `docs/tools/visual-verify.py` 中旧的 V4 `TARGETS['stats'] = (7.0, 11.0)` 预期数据页至少 7% 荧光绿，V5 收敛规范下数据页荧光绿收紧至 `0.56%`（≤10%）；需由 V5-V 按 V5 §2.3 同步更新 `visual-verify.py` 的荧光绿判据。
- `Videos` 页面的演示数据（`loadDemo()`）不包含真实 IndexedDB 视频 Blob，因此 `demo` 态展示空态，视频网格与回看器通过自测构造的多段 mock 元数据验证；真实视频播放需用户本地导入文件触发。

---

## 6. 还可以更好的 3 件事

1. **为 `Stats` 的 `Disclosure` 与 `Badges` 的 `Sheet` 补轻量交互单测**：把展开/收起状态同步和档位色渲染纳入 Vitest，防止后续改动回归。
2. **给 `GradeBars` / `TrendChart` 增加可选数据点语音播报摘要**：进一步提升移动端读屏体验，让图表趋势一句话可读。
3. **给 `Videos` 缩略图补充渐变骨架占位**：在大量本地视频翻页懒加载时，进一步降低视觉跳动感。
