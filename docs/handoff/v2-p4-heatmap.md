# P4 · 热力图空白格子的 aria-label —— 修完交接

**分支**:`feat/v2-heatmap-a11y`(基线 `origin/v2-dev` = 5b0009e)
**来源**:`docs/handoff/v2-audit.md` 的 P4(W3 归属)。

## 问题

`/stats` 的热力图(`src/features/charts/Heatmap.tsx`)给**每个**格子都写了 `aria-label`,
但 `role="button"` + `tabIndex` 只在「有记录且可点」时才加。空白日子的格子是没有 role 的 `<span>`,
`aria-label` 被读屏忽略 —— axe 报 **63 处 `aria-prohibited-attr`**。

## 改法

把 `aria-label` 挪进同一个条件里:只有真正可点的格子(有记录 + 传了 `onPickDay`)才有 `role="button"` 和名字;
空白格子不再挂 `aria-label`,只留 `title` 做鼠标悬浮提示。网格容器本身的汇总标签不变(「最近 12 周的攀岩热力图,共 N 条线路」)。

**没给 63 个空格子补 `role="img"`**:热力图的信息密度靠颜色,给每个空格子念一句「2026-09-14 0 条线路」只会更吵;
需要逐日数据的场景(点某天看明细)本来就只在有记录的日子上有。

## 验证(375×812,演示数据)

- axe 全量:9 条路由 **`aria-prohibited-attr` = 0**,其余规则也是 0(`color-contrast` 仍为 0,无新增违规)。
- 热力图结构:84 个格子中 **21 个可点**(都有 `role=button` + 名字,例如「2026-09-14 14 条线路,查看这天」),
  63 个空白格子不再带 `aria-label`;网格 `role="group"` + 汇总名仍在。
- 交互:点可点格子仍能打开当天明细;键盘 Tab 只落在可点的 21 个格子上(和改动前一致)。
- `tsc` 干净、`npm run build` 无 warning、`npm test` **320 passed**。
- 纯属性改动,**没有动任何样式/布局**,所以没有视觉变化。

## 剩下的

- P6(`/report/:ym` 缺 landmark,W4)、P7(难度柱焦点态,W3)仍未做。
- 本次只改了一个文件 `src/features/charts/Heatmap.tsx`。
