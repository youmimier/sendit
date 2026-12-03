# W3 任务书 — 统计引擎 + 数据页 + 成就徽章

**先读**:`docs/PLAN.md`、`docs/CONTRACTS.md`(第 5、6 节为你的核心契约)。
**分支**:`git worktree add ../sendit-w3 -b feat/w3-stats main`
**你的目录**:`src/lib/stats.ts` `src/lib/achievements.ts` `src/pages/Stats/` `src/pages/Badges/` `src/features/charts/` `src/features/badges/`。
**依赖**:W1 的 `src/ui/`(先自造私有版,W1 出后替换)。

## ⚠️ 你有最高优先级的交付:**`stats.ts` 必须最先完成并单独提交**
W1(首页)和 W4(月报/海报)直接依赖它。步骤:
1. 先实现 `stats.ts` 全部函数(签名以契约为准,**不得改签名**)+ 单元测试(vitest,边界:空数据、分母 0、跨月、跨年、仅 project)。
2. **提交并通知主控**,然后再做页面与成就。
3. 需要新增函数可以,只增不改。

## 任务清单
### A. 统计引擎 `lib/stats.ts`
实现契约第 5 节全部函数。定义清楚:完攀 = send+flash;最难完攀只看 send/flash;月份用本地时区;周连击以周一为周起点,当前周无记录但上周有则 streak 保持。

### B. 数据页 `/stats`(手写 SVG 图表,风格是重点,不要像 Excel)
- 顶部**超大数字墙**:攀岩次数 / 总线路 / 完攀率 / Flash 率 / 最高完攀 V 级(撞色色块拼贴,不是等宽卡片网格)
- **难度分布**:横向"攀爬柱"——每个 V 级一根柱,柱顶是岩点,完攀与 Flash 用两种颜色堆叠;可点击柱子高亮
- **月度趋势**:近 6/12 月次数柱状 + 完攀率折线,可切换范围(Chips)
- **成长曲线**:每月最高完攀难度折线,最高点贴一枚"PB!"贴纸
- **热力日历**:近 12 周,每格是"岩点"而不是方块,颜色深浅 = 当天条数
- **连击**:当前连续周数 + 最佳,带火焰贴纸
- 所有图表:入场动画(柱子"爬"上来)、`prefers-reduced-motion` 降级、空数据有占位
- 图表做成可复用组件放 `features/charts/`(W4 月报可能复用,如 `GradeBars`、`TrendLine`,props 要简洁、可设尺寸与配色、不依赖 store,数据由参数传入)

### C. 成就徽章 `lib/achievements.ts` + `/badges`
约 14 枚,中英文名,每枚有自绘 SVG 图标(岩点/贴纸风):
| 徽章 | 条件(target) | 档 |
|---|---|---|
| 初次登场 FIRST SEND | 完攀 1 条 | common |
| 闪电侠 FLASH! | 第 1 次 Flash | common |
| 十全十美 TEN DEEP | 累计 10 条完攀 | common |
| 百线斩 CENTURY | 累计 100 条完攀 | rare |
| 常客 REGULAR | 累计 10 次攀岩 | common |
| 岩馆房东 LOCAL | 累计 50 次攀岩 | rare |
| V3 突破 / V5 突破 / V7 突破 | 完攀对应级别 | common/rare/epic |
| 闪电三连 FLASH HAT-TRICK | 单次 Session 内 3 个 Flash | rare |
| 钉子户 NEVER QUIT | 单线 ≥10 次尝试后完攀 | rare |
| 周周不缺席 STREAK-4 | 连续 4 周 | rare |
| 一日十条 SEND-FEST | 单次完攀 ≥10 条 | rare |
- 徽章页:已解锁(彩色,带解锁日期)/ 未解锁(黑白剪影 + 进度条)分区;点击打开 Sheet 看详情
- 解锁动效组件 `BadgeUnlock`(给 W2 的小结弹层用,放 `features/badges/`,props 极简)

## 验收
- vitest 全绿;stats 函数对空数组不抛错
- 演示数据下每个图表都有真实数据且好看;空数据下有占位
- 图表在 375px 下无溢出,触摸目标足够
- `npx tsc --noEmit && npm run build` 通过

## 交接
`docs/handoff/w3.md`:stats 与 achievements 的行为定义(边界口径)、可复用图表组件清单与 props、已知问题。
