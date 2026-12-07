# R3 修复任务书(R1 审查结论落地)

用户已拍板(2026-12-07):
- 视觉:**C 折中**——恢复卡片描边与硬阴影,荧光绿面积仍控制在低水平,保留 V3 的留白与字号层级。
- 长按「记上去」复制上一条:**删掉**。
- 云账号/多设备同步:先不做,先补手动备份(R3-C,另行派单)。

通用纪律:自己的分支、自己的 worktree(不要占 `/home/h-youmimier/code/sendit`);基于 `origin/v2-dev`;只在自己分支提交并推送,不要合并、不要推 main/v2-dev;开工先回"收到,开始";门禁 `tsc 0 / build 无 warning / npm test 全绿`;验收用真实浏览器 375×812;完成后汇报分支、提交号、改动文件清单、实测证据。参考:`docs/QUALITY.md`、`docs/handoff/review-visual.md`(在 `origin/review/visual`)、`docs/handoff/review-log-flow.md`(已在 v2-dev)。

---

## R3-A · 视觉回归修复(分支 `fix/visual-identity`)

**允许改**:`src/ui/Card.module.css`、`src/styles/tokens.css`(只许微调,不许删 token)、`src/pages/{Home,Stats,Badges,History,Settings}/*.module.css`、`docs/handoff/v3-visual-fix.md`。
**不许改**:业务逻辑(`.tsx` 里除 className 外)、`store/`、`lib/`、Sheet/Toast 行为。

根因:V3 在 `Card.module.css` 去掉了 `3px 描边 + --shadow-hard`,`.black` 底色换成更灰的 `--c-graphite` 且没有荧光绿投影,各页跟着对齐 → 全站变平。QUALITY.md §2 要求"撞色成块,层次靠色块与硬阴影"。

要求:
1. 恢复 `.card` 的黑描边与硬阴影(描边可从 3px 收到 2px,但必须是实线黑边 + 硬阴影,不是模糊阴影)。`.black` 恢复 `--c-ink` 底 + 硬阴影。
2. **荧光绿面积不要回到改版前**。目标(375×812 首屏,`#C6FF00` 邻域占比):首页 10–13%、数据 8–11%、徽章 8–14%(改版前 15.95 / 14.69 / 22.18,V3 现在 7.22 / 2.34 / 1.61)。过量比过少更危险:一屏里荧光绿块不超过 2 个。
3. 数据页、徽章页是掉得最多的两页,优先处理:数据页的主数字区、徽章页的已解锁态要有荧光绿或橙色的"撞色块"。
4. 不恢复满屏旋转贴纸;每页最多 1–2 处 ±2–4° 的小旋转,且不能影响点击区域与文字对比度。
5. 对比度不退步:次要文字只用 `--c-mute-on-dark / --c-mute-on-light`(QUALITY.md §4);另顺手修 `src/ui/Sheet.module.css` `.subtitle` 的 `--c-grey`(纸底上 3.13:1,不达标)。
6. 全部交互元素 ≥44px;弹层与固定元素不得超出 375×812 视口。

验收我会做:改版前 / 现在 / 修复后 三栏联系图,像素统计荧光绿占比,axe 对比度扫描,首屏逐页看。

---

## R3-B · 记录流修复(分支 `fix/log-flow`)

**允许改**:`src/features/log/*`、`src/pages/Log/*`、对应测试、`docs/handoff/v3-log-flow.md`。
**不许改**:`types.ts`、`store/` 的数据结构、备份导出格式、其它页面。

1. **删除长按「记上去」复制上一条**:去掉 `ClimbComposer` 的 `pressTimer/longFired/onPressStart/clearPress`、`onCopyLast` prop、`Log` 页 `copyLast`、`logic.ts` 的 `copyDraft`(`draftFromClimb` 若编辑流还用就保留,并**顺手补 `routeId: c.routeId`**,线路不存在时不带),以及界面里"长按记上去 = 复制上一条"的提示文案。按钮只剩点击。清理后无死代码、无未使用 import。
2. **同步防重锁**(F2):`submit()` 用 `useRef` 同步锁,同一帧内连点 N 次只记 1 条;提交完成后释放。**不要用 debounce。** 单测 + 真实浏览器"同一帧 click 3 次 = 1 条"。
3. **存储写失败反馈冲突**(F7):`Log` 页监听 `STORAGE_ERROR_EVENT`,失败时撤销条换成"⚠ 没存上 · 去导出备份"并禁用撤销;去掉 2.5 秒强制跳设置页,改为用户手动点。屏幕上不能同时出现"没存上"和"已记下"。
4. 提交按钮在提交瞬间要有明确反馈(按下态/短暂 loading),不能让人以为没点上。
5. 保留并回归验证:撤销只撤最后一条、5 秒后撤销条消失、id 唯一。

验收我会做:同一帧连点 3 次、选线路记录后线路进度 +1、写满存储时的屏幕状态、撤销三场景,全部在 375×812 真实浏览器复测;并确认全仓库 grep 不到 `copyLast|onCopyLast|longFired|copyDraft`。
