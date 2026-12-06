# 联调清单(主控维护)

各窗口验收通过后、统一联调时处理。每项标明归属,处理完划掉并写提交号。

## 跨窗口功能
- [x] **热力日历点某天(主控完成:单场直接跳,多场弹选择;就近命中 28px;键盘可用)。原描述:热力日历点某天 → 跳该日 Session 详情**。归 W3(回填点击)。`/session/:id` 已在 main(W2),依赖已满足。一天多场时的处理要定:跳最近一场,或弹小列表。
- [x] **徽章解锁全局提醒**(主控完成:完攀后 1s 弹 BadgeUnlock,多枚按稀有度排队,撤销不发奖)。原描述::完攀后比对 `evaluate()` 前后差集,记录流/首页角标提示新徽章。逻辑归 W2 + 主控统一;`BadgeUnlock` 已备好(`src/features/badges/`,props `{ state, onClose?, autoHideMs? }`)。

## 一致性
- [x] 首页返工(CTA 上移首屏、战绩拼贴、涂鸦压字):主控代 W1 完成
- [x] 全站合成粗体清零:base.css 全局重置 + W2 逐条修复
- [x] 数据页空态「载入演示数据」(主控完成:数据页与首页均加二次确认)无二次确认,与设置页流程对齐(主控)
- [ ] 各页私有的 Sheet / Chip / 按钮样式,评估上收到 `src/ui/`(W3 的 Sheet 暂未替换成 W1 的)
- [x] 三处页面标题处理统一(数据 / 徽章 / 首页):数据、徽章、历史、设置、分析 52px 纸白;首页 46px 展示字,均去蓝影

## 未验证项(验收报告「未覆盖」)
- [x] Lighthouse 移动端性能 ≥ 85(2026-12-06 复测:首页 96–98 / 数据 94–99 / 徽章 99 / 历史 99 / 场次 98;详见 `docs/acceptance/2026-12-06-v3-lighthouse.md`)
- [ ] 真机 / iOS Safari:Web Share、震动、安全区(2026-12-06 Chromium 已验证 share 文件路径、下载回退、vibrate 模式、安全区变量;WebKit 因主机缺 libgtk-4 等未能启动,真机仍需验)
- [x] PWA 安装与离线(2026-12-06 复测:CDP installability 0 errors、manifest 4 图标 200、SW activated、离线可开 `/` `/stats` `/badges`;iOS 真机待测)
- [x] 对比度自动化检查(axe)(2026-12-06:12 条路由 + 5 个弹层 0 violations;海报工作台 4 条已修,`98438d9`)

## 流程问题
- [ ] 主目录(main 工作区)出现过非主控的未提交改动,涉及 `src/ui/Toast.module.css`、`src/ui/useLockBodyScroll.ts`,来源待确认,内容见 `git diff`
