# W4 任务书 — 月度战报 + 成绩海报

**先读**:`docs/PLAN.md`、`docs/CONTRACTS.md`。
**分支**:`git worktree add ../sendit-w4 -b feat/w4-report main`
**你的目录**:`src/pages/Report/` `src/features/report/` `src/features/poster/`。
**依赖**:`lib/stats.ts` 的 `monthStats`(Phase 0 有桩,W3 会实现真逻辑,**按契约签名开发,合并后自动生效**);W1 的 `src/ui/`;W3 的图表组件(可选,没有就自己画简版)。

## 这是最"社交产品"的部分,也是用户会截图发出去的东西——视觉要狠

### A. 月度战报 `/report/:yyyy-mm`
竖向全屏"故事卡"(类 Spotify Wrapped / Instagram Story),左右点按或滑动切换,顶部分段进度条。共 6–7 张,每张一个撞色主题:
1. **封面**:`MARCH WRAPPED` 超大字 + "你的 3 月战绩" + 岩点拼贴(黑底荧光绿)
2. **出勤**:进馆 N 次 / 活跃 N 天 + 热力日历(月视图,岩点格)(橙底)
3. **线路总量**:N 条线路、完攀率 xx%(数字滚动动画,涂鸦圈注)(蓝底)
4. **难度分布**:本月 `GradeBars`,"你的主战场是 V3"(纸白底)
5. **高光时刻**:最难完攀 V?、最佳单日、Flash 数、钉子户线路(尝试最多后完攀的那条)(黑底)
6. **成长对比**:较上月 ±N 条 / ±x% 完攀率,俏皮评语按涨跌切换文案(橙/绿)
7. **称号 + 本月新徽章 + 分享**:按数据给本月称号(如"Flash 狂魔""V 级攀登者""勤劳岩蜂""慢热玩家"——规则写进 `features/report/title.ts` 并有单测),底部 CTA「生成海报」
- 空月份:友好空状态,不崩
- 月份切换:顶部可切换有数据的月份

### B. 成绩海报 `features/poster/`
- 3 套模板(固定 1080×1920 渲染,屏幕上等比缩放预览):
  - **T1 街头贴纸**:黑底、荧光绿大数字、贴纸与撕纸拼贴、涂鸦圈注
  - **T2 复古目录**:纸白底、蓝黑双色印刷感、半调网点、编号条目像 90s 运动品牌目录
  - **T3 战绩票根**:橙底、竖向票根/条形码、打孔边,突出最高难度
- 内容:月份、品牌 SEND IT. 岩记 logo、核心 4 数字(次数/线路/完攀率/最高难度)、难度迷你分布、称号、可编辑昵称(本地保存,默认"CLIMBER")、底部水印
- 模板切换(横滑缩略图)、昵称编辑、**保存图片**(`html-to-image` → PNG)、**分享**(`navigator.canShare({files})` 可用则走 Web Share,否则下载)
- 还要支持"单次 Session 海报"(`<Poster session>`):给 W2 的详情页入口用,模板可复用同一套,只是数据源换成单次。暴露 `<PosterSheet data=… />` 组件
- 注意坑:字体需先 `document.fonts.ready` 再导出;避免跨域图片;iOS Safari 对 filter/blend-mode 渲染不一致——海报内**不要用 mix-blend-mode 与 CSS filter**,噪点用预渲染的 SVG;导出前先 await 一次预热渲染

## 验收
- 用演示数据在 3 套模板下各导出 1 张 PNG,尺寸 1080×1920,文字不被裁切、字体正确
- 极端数据:0 条线路、仅 1 条、昵称很长、当月没有完攀——海报都不破版
- 战报 375×812 下无溢出,切换流畅
- `npx tsc --noEmit && npm run build` 通过

## 交接
`docs/handoff/w4.md`:暴露的组件(`PosterSheet`、`MonthReport`)与 props、称号规则、已知问题(尤其 iOS/微信内置浏览器表现)。
