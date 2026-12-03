# W2 任务书 — 记录流 + 历史

**先读**:`docs/PLAN.md`(第 3、5 节)、`docs/CONTRACTS.md`(第 3、4 节数据模型与 store)。
**分支**:`git worktree add ../sendit-w2 -b feat/w2-log main`
**你的目录**:`src/pages/Log/` `src/pages/History/` `src/pages/SessionDetail/` `src/features/log/`。
**依赖**:W1 的 `src/ui/` 原语(Button/Chip/Stepper/SegmentedResult/Sheet…)。W1 出第一版前,你用 `features/log/` 里的私有简版先做**交互逻辑**,等 W1 提交后再替换视觉;不要自己去改 `src/ui/`。

## 核心目标:记一条线 ≤ 3 次点击,单手,戴粉手也能点

### A. 记录页 `/log`
- 无进行中 Session:显示"开始攀岩"(日期、岩馆可选)+ "补录过去的攀岩"入口(`createPastSession`)
- 有进行中 Session 时的主界面(自上而下):
  1. 顶栏:计时(已进行 mm:ss)、岩馆名(可点改)、**结束**按钮(→ 小结弹层)
  2. **本次实时战绩条**:N 条 · 完攀 · FLASH · 最高 V 级(随添加实时跳动)
  3. 已记线路列表(倒序,每条:GradeBadge + 结果贴纸 + 尝试次数,左滑/点开可编辑与删除)
  4. **底部固定录入面板**(拇指区):
     - 难度横向滚动 chips V0–V12,**默认选中 `lastGrade`**
     - `SegmentedResult`:完攀 / FLASH / 未完成
     - `Stepper` 尝试次数(选 FLASH 自动锁为 1;选完攀自动 ≥2;未完成任意)
     - 大按钮「记上去」→ `addClimb`,清空为默认值,并触发反馈:**完攀 = "STICK IT!"贴纸砸落;FLASH = 闪电爆裂;未完成 = 轻微晃动 + 俏皮文案**。`navigator.vibrate?.(…)`
     - 折叠的"更多"(线路名、岩点颜色、备注)——默认收起,不挡主路径
- 快捷:长按"记上去"= 复制上一条(同难度同结果)。撤销:添加后 Toast 带"撤销"5 秒
- **结束 Session 小结弹层**:本次数据 + 一句俏皮总评 + 可能解锁的徽章(调用 `lib/achievements.ts` 的 `evaluate` 对比前后,桩可用)+ "去看战绩 / 回首页"
- 不变量见契约第 3 节:UI 层必须保证不会写出非法组合(flash 且 attempts≠1 等)

### B. 历史页 `/history`
- 按月分组(月份标题用大号展示字),每个 Session 一张"票根"风格卡(日期大字、岩馆、条数、完攀/Flash、最高 V 级、迷你难度条)
- 顶部筛选 chips:全部 / 本月 / 含 Flash / 含 V4+;空状态引导
- 支持滚动性能(100+ 条不卡)

### C. Session 详情 `/session/:id`
- 头部大数据、线路完整列表、编辑/删除线路、编辑日期岩馆备注、删除整个 Session(二次确认)
- "分享这次战绩"入口:先放占位按钮跳 `/report/当月`(W4 后接)

## 验收
- 375×812 下,录入面板始终固定在拇指区,不被键盘/导航遮挡(留出 BottomNav 与 safe-area)
- 连续记录 10 条线路,点击总数 ≤ 30
- 刷新页面,进行中 Session 与已记线路不丢
- 在 `?demo` 数据与空数据下页面都正常
- `npx tsc --noEmit && npm run build` 通过

## 交接
`docs/handoff/w2.md`:做了什么 / 暴露的组件(如 `ClimbRow`、`SessionTicket` 可能被 W1 首页复用)/ 需要主控处理的契约缺口 / 已知问题。
