# 联调清单(主控维护)

各窗口验收通过后、统一联调时处理。每项标明归属,处理完划掉并写提交号。

## 跨窗口功能
- [ ] **热力日历点某天 → 跳该日 Session 详情**。归 W3(回填点击)。`/session/:id` 已在 main(W2),依赖已满足。一天多场时的处理要定:跳最近一场,或弹小列表。
- [ ] **徽章解锁全局提醒**:完攀后比对 `evaluate()` 前后差集,记录流/首页角标提示新徽章。逻辑归 W2 + 主控统一;`BadgeUnlock` 已备好(`src/features/badges/`,props `{ state, onClose?, autoHideMs? }`)。

## 一致性
- [x] 首页返工(CTA 上移首屏、战绩拼贴、涂鸦压字):主控代 W1 完成
- [x] 全站合成粗体清零:base.css 全局重置 + W2 逐条修复
- [ ] 数据页空态「载入演示数据」无二次确认,与设置页流程对齐(主控)
- [ ] 各页私有的 Sheet / Chip / 按钮样式,评估上收到 `src/ui/`(W3 的 Sheet 暂未替换成 W1 的)
- [ ] 三处页面标题处理统一(数据 / 徽章 / 首页),W3 返工中

## 未验证项(验收报告「未覆盖」)
- [ ] Lighthouse 移动端性能 ≥ 85(字体分片体积是最大变数)
- [ ] 真机 / iOS Safari:Web Share、震动、安全区
- [ ] PWA 安装与离线
- [ ] 对比度自动化检查(axe)

## 流程问题
- [ ] 主目录(main 工作区)出现过非主控的未提交改动,涉及 `src/ui/Toast.module.css`、`src/ui/useLockBodyScroll.ts`,来源待确认,内容见 `git diff`
