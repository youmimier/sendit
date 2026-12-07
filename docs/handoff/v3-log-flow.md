# R3-B · 记录流修复 — 交接文档

分支 `fix/log-flow`(worktree `/home/h-youmimier/code/sendit-log-fix`,基于 `origin/v2-dev` `13a8be8`)
任务书:`docs/briefs/R3-fixes.md` §R3-B · 审查依据:`docs/handoff/review-log-flow.md`

---

## ① 改了什么

**1. 删掉长按「记上去」复制上一条**
- `ClimbComposer`:移除 `lastClimb` / `onCopyLast` props、`pressTimer`、`longFired`、`clearPress`、`onPressStart`、`onClickSubmit` 以及 `onPointerDown/Up/Leave/Cancel`、`onContextMenu`;按钮只剩 `onClick={submit}`。
- 提示文案从「长按记上去 = 复制上一条」改为「选好难度和结果,点「记上去」」;`aria-label` 改为「记上去」。
- `Log` 页:删除 `copyLast` 回调、`copyDraft` / `toNewClimb` 导入、传给 composer 的 `lastClimb`。
- `features/log/logic.ts`:删除 `copyDraft`;`draftFromClimb`(编辑流仍在用)保留,并**补上 `routeId: c.routeId`**(线路已被删时由编辑流原有的线路校验/导入逻辑处理)。
- `features/log/index.ts`:去掉 `copyDraft` 导出。
- 全仓库 `grep -E 'copyLast|onCopyLast|longFired|copyDraft'` 无命中(见 ④)。

**2. 同步防重锁(F2)**
- `logic.ts` 新增 `createSyncLock()`:`enter()` 同步抢锁,`release()` 立即释放,`releaseAfterTask()` 把释放推到微任务。
- `ClimbComposer.submit()` 用 `useRef` 持锁:同一帧连点 N 次只走第一次;**成功后用 `releaseAfterTask()`**,避免同一任务里的后续 click 拿到旧 `draft` 闭包再记一条;无结果/提交失败立即释放。没有用 debounce。
- 单测:`createSyncLock` 三条(同任务只进一次、微任务后释放、release 立即释放)。

**3. 存储写失败反馈(F7)**
- `Log` 页监听 `STORAGE_ERROR_EVENT`(只看 `where === 'local'`):失败时清掉撤销状态,把底部条换成 **「⚠ 没存上 / 先去导出备份,再把这条补回来 / 去导出备份」**,点击跳 `/settings`;失败期间不再渲染「已记下」。
- 下一次提交开始时先清掉失败态,由新的事件决定结果。
- **去掉 2.5 秒强制跳设置页**:`src/layout/StorageWatcher.tsx` 删除 `setTimeout(() => navigate('/settings'), 2500)` 和不再使用的 `useNavigate`;并且**在 `/log` 页不再叠发全局 toast**(记录页自己已有操作条),其他页面行为不变。

**4. 提交瞬间反馈**
- 提交成功后按钮 320ms 内显示「记上了 ✓」并有一次短促的位移/亮度动画(`prefers-reduced-motion` 下不动画),随后恢复「记上去」。按钮原生 `:active` 位移保留。

**5. 保留撤销**
- 撤销逻辑没动:撤销只删最后一条、5 秒后消失、`uid` 唯一。失败态下撤销条被「没存上」替换(此时撤销没有意义)。

## ② 越界说明(任务书允许目录之外)

任务书允许改 `src/features/log/*`、`src/pages/Log/*`、测试、`docs/handoff/v3-log-flow.md`。但「去掉 2.5 秒强制跳转」和「不要在记录页重复提示」只能在 `src/layout/StorageWatcher.tsx` 实现(Log 页无法取消别人组件的定时器)。**只改了这一个文件的这两处**:删掉强制跳转 + 在 `/log` 跳过全局 toast;`STORAGE_ERROR_EVENT` 的文案、去重逻辑、其他页面提示都没有动。已在开工时向主控报备并说明默认执行方式。

## ③ 没有改什么

- 没有改 `types.ts`、`store/` 的数据结构、备份导出格式、其他页面。
- 没有用 debounce;防重是同步锁。
- 撤销的 5 秒语义、只撤最后一条、视频入口「+ 拍下」都保留。
- `draftFromClimb` 仍然给编辑流用;它新增的 `routeId` 只会让编辑时保留线路关联,不影响新建记录。

## ④ 测试与实测

**单测**:`features/log/logic.test.ts` 新增 `createSyncLock` 3 条、`draftFromClimb` 保留/缺省 `routeId` 2 条;全量 `npm test` **15 文件 342 用例全绿**。`tsc` 0、`npm run build` 无 warning。

**全仓库 grep**(验收要求):`copyLast|onCopyLast|longFired|copyDraft` → 无命中;`pressTimer|clearPress|onPressStart` 同样已清空。

**真实浏览器(Chromium 375×812,dev server 5110)**
| 场景 | 结果 |
|---|---|
| 同一帧 `click()` 3 次 | **1 条**,id 唯一 |
| 提交瞬间按钮 | 立即显示「记上了 ✓」,320ms 后恢复「记上去」 |
| 连记 4 条后撤销 | 4 → 3,掉的是最后一条;所有 id 唯一 |
| 撤销条 5 秒后 | 消失 |
| 选线路(测试线 05)后记录 | `climb.routeId` 与线路 id 一致,难度/名称带入 |
| 存储写满(`setItem` 抛 QuotaExceededError) | 底部显示「⚠ 没存上 / 去导出备份」,**不出现「已记下」**;3.2 秒后仍停在 `/log`(不再强制跳转,也不再叠全局 toast);点「去导出备份」→ `/settings` |
| 控制台 | 全程 0 报错/警告 |

截图:`/tmp/r3b-failed2.png`(失败条,按钮 44px,条在视口内)、`/tmp/r3b-after-click.png`、`/tmp/r3b-pulse.png`。

## ⑤ 已知限制(诚实)

- 写失败时那条记录**仍在内存里**(store 本来就这样):底部提示只保证诚实地告诉用户「没存上」,不会自动回滚;用户去导出备份时,内存里的这条**会**被导出(导出的是当前内存状态),但刷新后就没了。文案没有承诺「会自动重试」。
- 失败态只在下一次提交时自动清除;如果用户一直不记新记录,提示会留在屏幕上(直到离开页面)。这是有意的——不想让用户以为存上了。
- `StorageWatcher` 在 `/log` 跳过全局 toast 是按 `window.location.pathname` 判断的;如果以后 `/log` 改路由或加了子路径,需要同步改这一行。
- 同步锁只作用于同一个 `ClimbComposer` 实例;`key={target.id}` 切换场次会新建实例,但跨场次本来也不存在同一帧连点问题。
- 没有新增 E2E 脚本进仓库(`/tmp` 临时运行),验收复现步骤见上表。
