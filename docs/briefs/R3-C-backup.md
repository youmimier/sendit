# R3-C · 手动备份:让人知道自己备份到哪了,以及导入会毁掉什么

**分支**:`fix/backup-ux`(自己的 worktree,基于 `origin/v2-dev`,不要占 `/home/h-youmimier/code/sendit`)
**上游决定**:云同步/多设备先不做,先把手动备份做到"普通人能完成"(用户 2026-12-07 拍板)
**相关**:`docs/handoff/review-data-sync.md`(R1-C 报告,部分结论已被 R2 推翻)、`docs/handoff/v2-import-safety.md`(R2 导入安全)

---

## 0. 背景(先读,别照抄旧描述)

`docs/briefs/R3-fixes.md` 里 R3-C 原本写的是"设置页加导出到网盘提示、上次备份时间状态、备份提醒"——**这三件里有两件已经做完了**,不要再做一遍:

- 「上次备份」已经在设置页导出那一行显示(`src/pages/Settings/index.tsx:194`,`describeLastBackup`);
- 备份提醒已经在首页(卡片 + 「备份」/「稍后」,`src/pages/Home/index.tsx:153-160`,`shouldRemindBackup` 的 20 条 / 30 天 / 7 天稍后规则)。

**真正缺的是下面三件**,而且第三件是 bug。

---

## 1. 要求

### A. 导出之后,告诉人文件去哪了、怎么才是"真备份了"

现状:`downloadBackup()` 触发下载后只弹一句「已导出 json · 存好它」(`Settings:69`)/「已备份 · 文件存好,换手机也不怕」(`Home:41`)。在 iPhone 上,文件落到「文件 → 下载」,用户既不知道它去哪了,也不知道**躺在下载目录里不算备份**——换手机、清空间、无痕浏览都可能没了。

要做:
1. 导出成功后,给一次**具体**的去向说明,分平台:iOS 说清"存进「文件」App 或分享到网盘/微信收藏",Android/桌面说清下载目录 + 建议挪到网盘。用 `navigator.userAgent` 判断到 iOS/Android/其它三档即可,不要引依赖。
2. 设置页「导出 JSON」那一行常驻一句状态:上次备份 N 天前 / 还没备份过(已有),**补上**"当时 N 条、之后又新增 M 条"。数据都在 `BackupMeta.lastExportClimbs` 与当前总条数里,不要新增存储键。
3. 导出失败或下载被拦(拿不到 `URL.createObjectURL` / 点击无反应)要有出口:提示里给"再试一次"和"复制 JSON 到剪贴板"两条路。**只有提示没有出口 = 没做完。**

### B. 备份提醒的出口

现状:首页提醒卡点「备份」直接下载,点「稍后」snooze 7 天。缺的是:提醒只说"你的数据只在这台手机里",没说**多久没备份了**、也没有跳去设置页看完整状态的入口。

要做:
1. 提醒文案带上"上次备份 N 天前"(没备份过就说"还没备份过"),别只说条数。
2. 卡上补一个次级入口「备份说明」→ 去设置页(或就地展开),写清楚备份到哪、多久做一次、视频不在备份里。
3. 判断逻辑继续用 `shouldRemindBackup`(纯函数,别把判断挪进组件)。

### C. 【bug】导入会静默清空换线日历,必须计入差异并明示

`src/store/index.ts:243-253` 现在这样处理:

```ts
// 换线数据:文件里有就覆盖,没有(v1 老文件)视为空。结构不对的条目直接丢弃
const rawSets = !Array.isArray(data) && Array.isArray((data as any)?.routeSets) ? data.routeSets : [];
```

也就是说:导入一份**不带 `routeSets`** 的备份(V1 老文件、或手工精简过的文件),`set({ routeSets: [], routes: [] })` 直接把换线日历和线路**全清空**,而导入确认弹窗(`describeImportDiff`)一个字都不提,`ImportSummary` 里也没有这两个字段。用户以为只是恢复战绩,回头发现日历空了,还没有任何提示。

要求:
1. `ImportSummary` 增加 `droppedRouteSets` / `droppedRoutes`(当前本地有、备份里没有 → 会被清掉的换线数与线路数)。**只加 summary 字段,不要动导出格式、不要动 `types.ts` 的数据结构。**
2. `describeImportDiff()` 在有值时明确报出来,例如:"备份里没有换线日历,导入后你现在的 N 个换线、M 条线路会被清空"。
3. 确认弹窗里这一条要和其它丢弃项同样显眼(`danger` 文案里说清),**不要用"可能"、"建议"这类含糊词**。
4. 如果备份里**有** `routeSets` 但结构不合法的条目被过滤掉了,也要计数报出来,别默默丢。
5. 单测:`previewImport` 对「无 routeSets」「routeSets 部分非法」两种输入,summary 数值要对。

---

## 2. 允许改 / 不许改

**允许**:`src/lib/backup.ts`、`src/pages/Settings/*`、`src/pages/Home/*`、`src/ui/Sheet.*`(仅在必须时,且不改其它页面的行为)、对应测试、`docs/handoff/v3-backup.md`(新建,写改动与实测)。
**不许**:`src/types.ts` 的数据结构、导出 JSON 的字段与 `version`、`src/store/index.ts` 里除"换线丢弃计数"以外的地方、视频相关(`videoStore`/`videoMeta`/孤儿清理守卫 `videosLoad !== 'ok'` + 5 分钟宽限,**一律不要动**)、其它页面。

---

## 3. 门禁与验收要点

**门禁**:`tsc --noEmit` 0 错;`npm test` 全绿(当前基线 16 文件 345 用例,你新增后应更多);`npm run build` 通过且**不新增 warning**(chunk >500kB 的警告已经没有了,别让它回来)。

**我会亲自复测**(375×812 真实浏览器,`vite preview --bypass-lock`):
1. 导出后:去向说明出现、分平台文案对、条数与天数与我造的数据一致。
2. 导出被拦时的出口:能看到"再试一次"和"复制 JSON",两个都能用。
3. 首页提醒:带上次备份天数;点「备份说明」能到说明处。
4. 导入含 `routeSets` 的备份:弹窗**不**出现换线清空警告;导入后日历还在。
5. 导入不含 `routeSets` 的备份:弹窗**明确**报出"N 个换线、M 条线路会被清空";点取消后日历原样还在;点确认后日历为空且提示里说清楚了。
6. 控制台 0 报错;所有交互元素 ≥44px;不超视口。

**参考已有约定**:文案风格见 `docs/QUALITY.md` §2;`Sheet`/`Toast` 的行为不要改;异常状态必须给出口(主控验收标准)。

---

## 4. 交付

- 分支 `fix/backup-ux` 推 `origin`,**不合并不推 main/v2-dev**;
- 汇报:分支、提交号、改动文件清单、`tsc`/`test`/`build` 输出、上面 6 条实测证据;
- 开工先回一句"收到,开始";有拿不准的(尤其 A 的平台文案)先问,别硬猜。
