# R3-C · 手动备份 UX 与导入清空换线 — 交接文档

分支 `fix/backup-ux`(worktree `/home/h-youmimier/code/sendit-backup-ux`,基于 `origin/v2-dev` `d914a79`)
任务书:`docs/briefs/R3-C-backup.md` · 上游:R1-C 数据审查、R2 导入安全

---

## ① 改了什么

**A. 导出之后:文件去哪了、什么才算真备份(含失败出口)**
- `lib/backup.ts` 新增:
  - `detectBackupPlatform(ua, touchPoints?)` → `ios` / `android` / `desktop`(iPadOS 13+ 伪装成 Mac 时用触摸点补判);
  - `backupDestination(platform)` → `{ title, steps[], truth }`,三档文案都写明「只躺在下载目录不算备份」;
  - `describeBackupStatus(meta, currentClimbs, now)` → 「上次备份:3 天前 · 当时 40 条,之后新增 7 条」/「还没备份过 · 战绩可带走,视频文件不在里面」;
  - `copyText(text)` → 剪贴板(优先 `navigator.clipboard`,失败回退 `execCommand`)。
- 设置页「导出 JSON」行常驻状态改用 `describeBackupStatus`:带上次备份天数 + 当时条数 + 之后新增条数(数据全部来自 `BackupMeta.lastExportClimbs` 与当前总条数,**没有新增存储键**)。
- 新增 `pages/Settings/BackupResultSheet.tsx`:导出后弹一次说明 —— 下载到哪、怎么挪出去、视频不在备份里,并提供 **「复制 JSON」** 与 **「再试一次」** 两个出口。
  - 导出调 `downloadBackup` 抛错(浏览器拦下载 / 不支持 `createObjectURL`)时,同一张 Sheet 标题变成「下载被浏览器拦住了」,并提示复制或重试;
  - 「点击无反应」本身**无法被程序检测**,所以成功态也始终提供「复制 JSON」作为退路(按钮文案会变「已复制 ✓」)。
- 首页的「备份」按钮也走同一张 Sheet,不再只弹一句 toast。

**B. 首页备份提醒的出口**
- 提醒卡文案补上 `describeBackupStatus`:没备份过会直说,备份过显示天数 + 新增条数。
- 卡上新增「备份说明」入口 → `/settings#backup`;设置页新增常驻的「备份到哪了?」说明块(平台去向、多久做一次、视频不在备份里),带 `id="backup"`,进入时自动 `scrollIntoView`。
- 判断逻辑仍在 `shouldRemindBackup`,没有挪进组件。
- 顺手把提醒卡的「备份 / 稍后」按钮从 36px 提到 **44px**(验收要求所有交互 ≥44)。

**C.【bug】导入会静默清空换线日历**
- `ImportSummary` 新增:`droppedRouteSets`、`droppedRoutes`(本地有、备份里没有 → 会被清掉)、`invalidRouteSets`、`invalidRoutes`(文件里结构不合法或所属批次不在文件里 → 被跳过)、`hasRouteSets`(备份里到底有没有这个字段,决定文案)。
- `previewImport` 统一解析/校验 `routeSets` / `routes`(`isValidRouteSet` / `isValidRoute` 从 store 挪到 `lib/backup.ts`,避免两套校验);返回值里带上校验后的 `routeSets` / `routes`,`store.importJSON` 直接使用,保证「弹窗说的」和「真正导入的」是同一份结果。
- `describeImportDiff` 明确报出:
  - 没有 routeSets:「备份里没有换线日历,导入后你现在的 1 个换线、2 条线路会被清空」;
  - 文件里换线不全:「备份里的换线日历不全,导入后你现在的 N 个换线、M 条线路会被清空」;
  - 结构不合法:「文件里有 X 个换线、Y 条线路结构不对,已跳过」。
  确认框仍是 `danger`,和视频/记录丢弃项同级显示。
- 导入成功的撤销条文案也补了「清空 N 个换线」,避免用户事后才发现。

## ② 没改什么

- 没改 `types.ts` 数据结构、导出 JSON 字段与 `version`(仍为 2)。
- 视频相关(`videoStore` / `videoMeta` / 孤儿清理守卫 / 宽限期)一行没动。
- `store/index.ts` 只改了 `importJSON` 的换线校验/计数(改用 preview 结果)和删掉本地重复的 `isValidRouteSet` / `isValidRoute`;其它 action 未动。
- 其它页面未改;`Sheet` / `Toast` 行为未改。

## ③ 已知限制(诚实)

- **「点击下载但浏览器毫无反应」检测不到**:只有 `URL.createObjectURL`/`downloadBackup` 抛错才会走失败态;否则一律按成功提示,但成功 Sheet 里也一直有「复制 JSON」,用户永远有第二条路。
- 平台判断靠 UA:正常 iPhone/iPad、Android 可分辨;iPadOS 13+ 桌面模式用「Macintosh + 触摸点」补判,桌面 Mac 带触摸屏(Hackintosh 等)可能误判成 iOS;文案只是引导,不影响导出本身。
- 剪贴板依赖浏览器权限/用户手势;两者都失败时按钮会停在「复制 JSON」,没有额外错误提示(只在文档里说明)。
- 首页备份卡变高后,在 375×812 首屏会被底部导航挡住下半部分,需要下滑查看;按钮本身 ≥44px,滚动后完整可见。
- 备份说明块里的「建议每个月/每 20 条导出一次」是固定文案,没有根据 `shouldRemindBackup` 的参数动态生成。
- iOS「文件」App 的具体路径(`浏览 → 下载` / iCloud 云盘)基于常识,**未在真机核对**;Android 各家文件管理器路径也各有差异。
- `invalidRoutes` 把「结构不合法」和「所属批次不在文件里」合并计数(都属于「文件里有但导入会丢」),没有拆成两个数字。

## ④ 测试与实测

**单测**:`backup.test.ts` 新增 7 条(平台识别 5 种 UA、三档去向都含「不算备份」、备份状态 4 种、无 routeSets 全量清空、文件里只有部分换线、非法换线计数、换线一致不告警);`store.test.ts` 新增 2 条(不带 routeSets 清空并计数、带 routeSets 保留)。
**门禁**:`tsc` 0、`npm test` **16 文件 354 用例全绿**、`npm run build` 通过无新增 warning。

**真实浏览器(Chromium 375×812,dev server 5117)**
| 任务书验收点 | 实测 |
|---|---|
| 1 导出后的去向说明、分平台文案、条数天数 | Sheet 标题「备份文件已导出」,桌面档文案「文件存到了浏览器的下载目录…」;导出后行状态「上次备份:今天 · 当时 3 条,没有新增」 |
| 2 导出被拦的出口 | 打桩让 `URL.createObjectURL` 抛错 → 标题「下载被浏览器拦住了」;「复制 JSON」后剪贴板 1,316 字符且含 `"app"`,按钮变「已复制 ✓」;恢复后「再试一次」→ 回到成功态 |
| 3 首页提醒 + 备份说明 | 21 条未备份:「21 条线路只存在这台手机里 / 还没备份过…」;点「备份说明」→ `/settings#backup`,`#backup` 说明块存在且内容正确 |
| 4 导入含 routeSets | 弹窗**无**换线清空警告(同数据时用简短文案),导入后 routeSets 1 / routes 2 保留 |
| 5 导入不含 routeSets | 弹窗:「备份里没有换线日历,导入后你现在的 1 个换线、2 条线路会被清空」;「再想想」后 routes 仍为 1/2;确认后 0/0,撤销条「已导入 1 次攀岩、3 条线路 · 清空 1 个换线」 |
| 6 布局/控制台 | 横向溢出 0;Sheet 内按钮:关闭 44×44、复制/再试一次 48;控制台 0 报错 |

截图:`/tmp/r3c-export.png`(导出说明)、`/tmp/r3c-blocked.png`(被拦 + 复制)、`/tmp/r3c-home.png`(提醒卡)、`/tmp/r3c-import-warning.png`(清空换线警告)。
