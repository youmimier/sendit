# W1 任务书 — 设计系统 + 首页 + 设置

**先读**:`docs/PLAN.md`(尤其第 4 节设计方向)、`docs/CONTRACTS.md`(目录所有权、token)。
**分支**:`git worktree add ../sendit-w1 -b feat/w1-design main`
**你的目录**:`src/ui/` `src/layout/` `src/pages/Home/` `src/pages/Settings/` `public/fonts` `public/icons`,以及扩展 `src/styles/base.css`。

## 你是整个产品"气质"的负责人
其他三个窗口都要用你的原语。**第一优先级:尽早(先做 ui/ 原语,约前 30% 时间)提交一版可用原语**,通知主控,否则别人只能自造。

## 任务清单
### A. 设计系统原语(`src/ui/`,每个带 `.module.css`,并做一个 `/dev/ui` 临时展示页方便验收,不进正式导航)
- `Button`(variant: neon / orange / blue / black / ghost;size: lg 56px / md;硬阴影 + `:active` 收缩)
- `Chip`(难度/标签选择用,选中态撞色反转)
- `Sticker`(旋转角度 prop、白色描边外轮廓、可选文字/图标;预设 `STICK IT!` `FLASH` `NEW` `🔥`)
- `Tape`(胶带装饰,斜贴)
- `TornEdge`(SVG 撕纸分隔,上/下两个方向,颜色可配)
- `Scribble`(涂鸦:圈、下划线、箭头、星星,SVG)
- `HoldIcon`(岩点图形 ×6 种形状,颜色可配)+ `GradeBadge`(按 `gradeColor` 显示 V 级)
- `Card`(纸白/黑两种、硬描边、可带胶带)
- `Stepper`(− 数字 +,大按钮,给尝试次数用)
- `SegmentedResult`(完攀 / FLASH / 未完成 三选一大按钮,W2 会直接用)
- `Sheet`(底部弹层)、`Toast`、`ConfirmDialog`
- `NumberStat`(超大展示数字 + 小标签,Anton 字体,可带涂鸦圈注)
- `Marquee`(横向滚动跑马灯文字条,装饰用)
### B. 布局与全局
- `AppShell`(内容区 + 安全区 + 滚动)、`BottomNav`(5 项,**中间"＋"凸起圆形大按钮**,图标自绘 SVG,当前项用荧光绿块高亮)
- 字体:Google Fonts 或本地 woff2(优先本地,放 `public/fonts`),`font-display:swap`
- `base.css`:reset、噪点纹理(SVG feTurbulence data-URI)、半调网点背景工具类、`prefers-reduced-motion`
### C. 首页 `/`(最重要的视觉页)
- 顶部品牌区:**SEND IT.** 超大压缩字 + "岩记"手写体 + 贴纸/涂鸦装饰,背景黑 + 岩点散点
- 本月战绩速览(次数 / 完攀 / Flash / 最高难度),调用 `lib/stats.ts` 的 `monthStats`(桩可用)
- 「开始攀岩」超大荧光绿按钮 → 调 `startSession()` 后跳 `/log`;有进行中 Session 时变成"继续攀岩 · 已记 N 条"
- 最近一次攀岩小卡(贴胶带);本月战报入口(橙色横幅,跳 `/report/当前月`)
- 跑马灯 + 一句随机俏皮文案
- 空状态:无数据时的引导 + "先看看演示数据"
### D. 设置 `/settings`
导出 JSON(下载)、导入 JSON、载入演示数据(确认弹窗)、清空数据(二次确认)、关于/版本。

## 验收
- `/dev/ui` 展示全部原语,375px 宽度下无溢出
- 首页在"空数据 / 演示数据 / 有进行中 Session"三种状态下都好看
- 所有按钮 ≥ 44px,`:active` 有反馈,图标按钮有 aria-label
- 不出现渐变、灰色大面积背景、圆角过大的"SaaS 卡片"
- `npx tsc --noEmit && npm run build` 通过

## 交接
写 `docs/handoff/w1.md`:原语清单 + 每个的 props 一句话 + 已知问题。**原语 API 稳定后(第一次提交)就通知主控**,之后不要做破坏性改动。
