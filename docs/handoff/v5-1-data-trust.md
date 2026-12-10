# V5.1 · 数据可信核心层交接单

- **分支**：`feat/v5-1-data-trust`（基于 `origin/v2-dev` `fe6a708`）
- **契约依据**：`docs/briefs/V5.1-data-trust.md`、`docs/PRODUCT-V5.md` §4.1
- **文件边界**：严格仅改动允许文件，**未触碰**任何 `src/pages/*`、`src/ui/*`、`src/layout/*`、`src/features/*`（与 V5 Phase 1 零文件重叠）。

---

## 1. 交付文件清单

| 文件 | 变更摘要 |
|---|---|
| `src/types.ts` | 仅为 `Climb`、`Session`、`RouteSet`、`Route`、`VideoClip` 增补可选 `updatedAt?: number` 与 `deletedAt?: number`，现有字段与语义零改动 |
| `src/lib/backup.ts` | `BACKUP_MAX_VERSION = 3`；严格版本校验（拒收 `> 3` 及非有限正整数/类型错误版本，向下兼容缺失/`1`/`2`/`3` 及裸数组）；重复 ID 拒收（`sessions`/`climbs`/`routeSets`/`routes`）；默认 `mode: 'merge'` 合并导入（保留本机独有、同 id 较新 `updatedAt` 胜出、同 id `Session` 内 `climbs` 按 id 合并、完整尊重 `TombstoneMap` 墓碑与恢复）；保留 `mode: 'replace'` 覆盖导入；新增 `ImportSummary.backupVideosIgnored` 与 `droppedVideos` 透明计数及 `importDiffLines` 提示；`takeImportSnapshot` 支持保存/恢复 `tombstones` |
| `src/store/index.ts` | 创建/更新 `Session`/`Climb`/`RouteSet`/`Route`/`VideoClip` 均写入 `updatedAt = Date.now()`；删除上述实体写入 `tombstones`（仅非空桶写入 `sendit.v1` localStorage，老用户缺省自动归一为空墓碑）；`exportJSON()` 导出 `version: 3` + `tombstones`；`importJSON(json, options?: { mode?: 'merge' \| 'replace' })` 默认 `'merge'`，同步保留已存活场次视频元数据并清理悬空 `climbId`/`routeId` |
| `src/lib/persist.ts` | 新增浏览器安全持久存储封装：`PersistStatus`、`getStoragePersistStatus()`、`requestPersistentStorage()`、`describePersistStatus(status)`（Node/无 `navigator.storage` 返回 `'unsupported'`，`denied`/`unsupported` 时 `suggestAddToHome: true` 并引导「添加到主屏幕」与定期备份） |
| `src/lib/backup.test.ts` | 增补至 38 条用例，覆盖 28+27 防丢合并、同 id 新旧冲突与 climbs 内合并、墓碑胜出/恢复/内联 `deletedAt`、老数据缺省 `updatedAt` 兜底、版本闸门、4 类重复 ID 拒收、`droppedVideos`/`backupVideosIgnored`、覆盖与合并模式换线日历差异 |
| `src/lib/persist.test.ts` | 新增 4 条用例，覆盖 Node/无 `navigator.storage` 安全返回、`granted`/`denied`/`unsupported`/`unknown` 4 状态及 `describePersistStatus` 引导文案 |
| `src/store/store.test.ts` | 增补至 54 条用例，覆盖 `updatedAt` 写入、`tombstones` 写入与 v3 导出、28+27 防丢合并、跨设备墓碑传播与恢复、climb 墓碑联动解除视频 `climbId`、撤销快照恢复 `tombstones` |

---

## 2. 门禁实测结果

| 门禁 | 命令 | 结果 |
|---|---|---|
| TypeScript 静态检查 | `npx tsc --noEmit` | **0 错误**（含 `Settings/index.tsx` 现有无参调用完全兼容） |
| 单元测试 | `npm test -- --run` | **20 文件 414 / 414 通过**（较基线 392 新增 +22 条用例） |
| 生产构建 & 主包体积 | `npm run build` | **0 warning**，主包 `dist/assets/index-*.js` = **479.96 kB**（gzip `156.17 kB`，满足 ≤ 480 kB） |

---

## 3. 变异测试实跑日志（红 → 绿）

命令：`npx vitest run src/lib/backup.test.ts src/store/store.test.ts`（92 条用例）

### M1 · 合并导入防丢（将 `previewImport` 默认模式改坏为 `'replace'`）
- **改坏后（RED，exit=1）**：`15 failed | 77 passed (92)`
  - `FAIL src/lib/backup.test.ts > V5.1 默认合并导入、冲突裁决与墓碑 > 防丢核心场景:本地 28 次攀岩导入旧 27 次备份 → 结果保持 28 次且视频不丢`
  - `FAIL src/lib/backup.test.ts > V5.1 默认合并导入、冲突裁决与墓碑 > 同 id Session 合并:较新 updatedAt 胜出，内部 climbs 也按 id 合并并各自取较新`
  - `FAIL src/lib/backup.test.ts > 换线日历差异(C):覆盖与合并模式 > 合并模式:备份里没有 routeSets 时保留本机换线日历，不清空`
  - `FAIL src/store/store.test.ts > V5.1 数据可信: updatedAt 写入、墓碑传播与 28+27 防丢合并 > 28 次本地记录导入旧 27 次备份 → 仍保持 28 次且第 28 次视频完好`
  - （其余 11 条合并模式断言同步变红）
- **恢复后（GREEN，exit=0）**：`Test Files 2 passed (2) · Tests 92 passed (92)`

### M2 · 版本闸门（绕过 `version` 合法性与 `> BACKUP_MAX_VERSION` 校验）
- **改坏后（RED，exit=1）**：`3 failed | 89 passed (92)`
  - `FAIL src/lib/backup.test.ts > V5.1 版本校验闸门 > version > 3 拒绝导入并提示先更新 App`
  - `FAIL src/lib/backup.test.ts > V5.1 版本校验闸门 > 非有限正整数或类型错误的 version 全部拒绝并给清晰中文报错`
  - `FAIL src/store/store.test.ts > R2 & V5.1 导入安全:预览、合并/覆盖、版本闸门、重复 ID 拒收、撤销 > version > 3 或非法 version 拒绝导入并给出清晰中文报错`
- **恢复后（GREEN，exit=0）**：`Test Files 2 passed (2) · Tests 92 passed (92)`

### M3 · 重复 ID 拒收（关闭 `findDup` 重复 ID 检查）
- **改坏后（RED，exit=1）**：`5 failed | 87 passed (92)`
  - `FAIL src/lib/backup.test.ts > V5.1 重复 ID 严格拒收 > 重复 session id 直接拒收并报出冲突类型`
  - `FAIL src/lib/backup.test.ts > V5.1 重复 ID 严格拒收 > 重复 climb id(同场次内或跨场次)直接拒收`
  - `FAIL src/lib/backup.test.ts > V5.1 重复 ID 严格拒收 > 重复 routeSet id 直接拒收`
  - `FAIL src/lib/backup.test.ts > V5.1 重复 ID 严格拒收 > 重复 route id 直接拒收`
  - `FAIL src/store/store.test.ts > R2 & V5.1 导入安全:预览、合并/覆盖、版本闸门、重复 ID 拒收、撤销 > 重复 session / climb / routeSet / route id 全部拒收且不污染现有数据`
- **恢复后（GREEN，exit=0）**：`Test Files 2 passed (2) · Tests 92 passed (92)`

### M4 · 墓碑生效（关闭会话合并中的墓碑覆盖与防复活判断）
- **改坏后（RED，exit=1）**：`3 failed | 89 passed (92)`
  - `FAIL src/lib/backup.test.ts > V5.1 默认合并导入、冲突裁决与墓碑 > 墓碑胜出:本地墓碑抑制旧备份中的已删记录;备份墓碑删除本地较旧记录`
  - `FAIL src/lib/backup.test.ts > V5.1 默认合并导入、冲突裁决与墓碑 > 带内联 deletedAt 的条目不进入活跃数组，且作为墓碑抑制较旧本地记录`
  - `FAIL src/store/store.test.ts > V5.1 数据可信: updatedAt 写入、墓碑传播与 28+27 防丢合并 > 墓碑跨设备合并生效:本地删掉后导入旧备份不复活;更新的编辑可恢复`
- **恢复后（GREEN，exit=0）**：`Test Files 2 passed (2) · Tests 92 passed (92)`

---

## 4. 供主控后续 UI 接线参考（本分支未改 UI）

1. **设置页导入模式切换**：`previewImport(text, { ...state }, { mode })` 与 `importJSON(text, { mode })` 均已默认 `mode: 'merge'`；UI 只需增加显式「覆盖导入（二次确认）」入口传 `{ mode: 'replace' }`，并在导入结果条展示 `summary.droppedVideos` 与 `summary.backupVideosIgnored`。
2. **「我的」页持久存储卡片**：直接调用 `getStoragePersistStatus()` / `requestPersistentStorage()` + `describePersistStatus(status)`，当 `suggestAddToHome === true` 时展示「添加到主屏幕」引导。
