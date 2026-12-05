# V2 · W4 视频 — 交接文档

分支 `feat/v2-video`(worktree `../sendit-w4`)
目录:`src/lib/videoStore.ts`(+ 测试)、`src/features/video/`、`src/pages/Videos/`
任务书:`docs/briefs/V2-W4-video.md` · 契约:`docs/CONTRACTS.md` §10

> 本文所有"已验证"都指在桌面 Chromium 里截图/脚本实测;**没有 iOS 真机**,真机项统一写在 ⑦。

---

## ① 做了什么

### A. 存储层 `src/lib/videoStore.ts`(已提交 `5ef1d5f`,主控已验收)
- 原生 IndexedDB,库 `sendit-video` / object store `blobs`,key = `VideoClip.id`,不引依赖。
- `putVideo` · `getVideoBlob` · `deleteVideo` · `listStoredIds` · `estimateUsage`(不支持返回 `null`)· `requestPersistence`(不支持/被拒返回 `false`)· `cleanupOrphans` · `saveVideo`。
- 写入顺序 `saveVideo(id, blob, writeMeta)`:先写文件 → 再写元数据;元数据失败回滚删文件。
- 所有失败归一成 `VideoStoreError`(`unsupported` / `quota` / `blocked` / `io`),UI 据此给人话。
- **主控补充要求 ①**:`writeMeta` 抛 `QuotaExceededError` 时由 `wrapStorageError` 归为 `quota`,单测见 `src/lib/videoStore.test.ts` →「元数据写失败时保留配额错误码」(复核确认:上一窗口已包含在 `5ef1d5f`,本轮未改动)。
- **主控补充要求 ②**:封面实测数据见 ③ 末尾。

### B/C/D. 导入 / 相册 / 回看(本轮新写)
- `src/features/video/`:
  - `AddVideoSheet` — 底部弹层:「选择视频」(`<input type="file" accept="video/*">`)+「拍一段」(`capture="environment"`);选完选攀岩(默认进行中 → 最近一次 → 没有则提示去 `/log`)与可选线路;>200MB 先要求勾选确认;导入中禁用全部操作,防止重复提交;首次导入调 `requestPersistence()` 并在拿不到时温和提示"添加到主屏幕"。
  - `importVideo` — `newVideoId()` → `probeVideo` → `saveVideo`(文件成功才写元数据,元数据失败回滚)。
  - `probeVideo` — `<video>`+`<canvas>` 取时长与封面;封面自适应压缩到 ≤4KB;任何一步失败都只丢封面/时长,不影响导入。
  - `VideoViewer` — 全屏黑底 `<video controls playsInline preload="metadata">`;显示那天/岩馆/难度/体积/时长,可跳 `/session/:id`;分享优先 `navigator.share({ files })`(先 `canShare`),否则下载;删除走 `@/ui/ConfirmDialog`,文案写明"备份里没有视频"。
  - `useVideoBlob` — 按 id 取 Blob 建 objectURL,**切换/卸载时延迟 1s revoke**(立刻 revoke 会让还在解码的 video 报 `ERR_FILE_NOT_FOUND`)。
  - `group.ts` — 月 → 日/岩馆的纯函数归档(带单测)。
  - `format.ts` — 字节/时长/日期格式化(带单测)。
- `src/pages/Videos/index.tsx` + `Videos.module.css` — 整页替换 `ComingSoon` 占位:
  - 自动整理:`DECEMBER / 2026 · 12 月 · N 段` → 大号日期(03)+ 星期 + 岩馆 → 拍立得卡片(胶带、难度角标、时长角标、体积 + 线路名)。
  - 空状态:贴纸 + 岩点 + 跑马灯,文案沿用现有语气。
  - 分页:每次 24 条,`IntersectionObserver` 触底自动加载 + 兜底"再看 N 段"按钮;`loading="lazy"` 加载封面。
  - 顶部:段数、**整个站点**已用空间(`estimateUsage`)、视频文件合计(元数据 `sizeBytes` 求和);`≥80%` 出橙色警示贴纸。
  - 页脚文案:「视频只存在这台手机上;备份 JSON 不含视频文件。」
- 本轮**修掉的草稿问题**(逐条见 ③ 的自测记录)。

---

## ② 对外暴露

### `src/lib/videoStore.ts`
```ts
type VideoErrorCode = 'unsupported' | 'quota' | 'blocked' | 'io'
class VideoStoreError extends Error { code: VideoErrorCode }
interface StorageUsage { usage: number; quota: number }

putVideo(id: string, blob: Blob, backend?: VideoBackend): Promise<void>
getVideoBlob(id: string): Promise<Blob | null>
deleteVideo(id: string): Promise<void>
listStoredIds(): Promise<string[]>
estimateUsage(): Promise<StorageUsage | null>          // 不支持 → null,不抛错
requestPersistence(): Promise<boolean>                 // 不支持/被拒 → false,不抛错
saveVideo(id, blob, writeMeta: () => void | Promise<void>): Promise<void>
getVideoStoredAt(id, backend?): Promise<number | null>   // 文件写入时间;老数据/读不到 → null
cleanupOrphans(validIds: Set<string>, opts?: { now?, graceMs?, backend? }): Promise<string[]>
                                                          // 只删超过宽限期的孤儿,返回删除的 id
cleanupOrphansWhenReady(videosLoad: 'pending' | 'ok' | 'failed', validIds: Iterable<string>,
                        opts?): Promise<string[]>         // videosLoad !== 'ok' 时一律不删;
                                                          // ok 时允许空集合(用户删光)但受宽限期保护
ORPHAN_GRACE_MS = 5 * 60_000                              // 孤儿宽限期
wrapStorageError(err: unknown): VideoStoreError
createIdbBackend(factory?: IDBFactory): VideoBackend     // 第二个参数 backend 仅测试注入
```
`backend` 注入参数是给单测用的;业务代码不要传。**IndexedDB 版本 v2**:每条记录从裸 `Blob` 变成 `{ blob, at }`,`at` 是写入时间;v1 老数据在升级事务里就地迁移,`at` 记成升级时刻(先走一遍宽限期,不误删)。

### `src/features/video/`
| 导出 | 说明 |
|---|---|
| `AddVideoSheet` | `{ open, onClose, onImported(clip, { persisted, metaDurable }), defaultSessionId?, defaultClimbId? }` |
| `VideoViewer` | `{ clip: VideoClip \| null, onClose }` |
| `importVideo(input)` | `{ file, sessionId, climbId? } → { clip, thumbBytes, metaDurable }` |
| `videoErrorMessage(err)` | 存储错误 → 人话 |
| `LARGE_VIDEO_BYTES` | 200MB |
| `probeVideo(blob)` | `{ thumbDataUrl?, durationSec? }`,不抛错 |
| `MAX_THUMB_BYTES` | 4096 |
| `groupVideos(videos, sessions)` | `VideoMonth[]`,月/日/岩馆排序 |
| `formatBytes` / `formatDuration` / `splitDate` / `dataUrlBytes` | 展示工具 |

页面:`/videos`(`src/pages/Videos/index.tsx`,默认导出 `VideosPage`),路由已由主控接好。

---

## ③ 自测记录

工具:dev server `127.0.0.1:5104`、`docs/tools/shot.py` + 自建 Playwright 脚本(构造封面/假 Blob/伪 `storage.estimate`;脚本在 `/tmp`,不进仓库)。
**没有真实视频素材进仓库**:所有视频都用 `<canvas>.captureStream()` + `MediaRecorder` 现场生成 VP8 webm,封面用与 `probeVideo` 相同的编码路径。

截过的图(均 375×812 @2x,另抽查 390×844):
| 状态 | 文件 | 结论 |
|---|---|---|
| 空 | `/tmp/w4-empty.png` | 溢出 0,控制台无报错 |
| 3 条 | `/tmp/w4-three.png` | 跨月分组正常 |
| 200 条 | `/tmp/w4-many-top.png`、`/tmp/w4-many-mid.png` | 首屏 24 张,滚动后 48 张;溢出 0 |
| 回看 | `/tmp/w4-viewer.png` | 播放器、元信息、分享/删除按钮完整 |
| 删除确认 | `/tmp/w4-delete.png` | 弹窗在播放器**之上** |
| 文件丢失 | `/tmp/w4-missing.png` | `FILE GONE` + 删除出口,无白屏 |
| 空间警示 | `/tmp/w4-spacewarn.png` | 9.2/10 GB 触发橙色贴纸 |
| 导入弹层 | `/tmp/w4-sheet.png`、`/tmp/w4-sheet-file.png` | 选文件、选攀岩/线路、底部操作常驻 |
| 大文件确认 | `/tmp/w4-big-warn.png` | 210MB 文件名/体积/勾选完整 |
| 导入后 | `/tmp/w4-after-import.png` | 封面、体积、计数都更新 |

**发现并修掉的问题**
1. **删除确认弹窗被播放器盖住**(截图发现点"删除"没反应):`ConfirmDialog` 是 `z-index:950`,而草稿的 Viewer/Sheet 用了 `1000`。已统一改成 `900`(与 `ui/Sheet` 一致),`ConfirmDialog` 950、`Toast` 1000 都在上面。**这是本轮最严重的可见 bug。**
2. **封面 4KB 根本压不到**:草稿只降质量(320px 最低 0.22),实测照片类画面仍有 6.3KB,`encode` 于是返回 `undefined` —— 真实素材会大面积没有封面。改成**先降质量(0.5→0.4→0.3)再降尺寸(320→256→208→168)**,命中即收,全不合格才不给封面。
3. **取帧在无时长信息的格式上失败**(录屏/部分 webm):`seeked` 超时后原来直接放弃。补了 `loadeddata` 兜底,取当前帧;修完后同一段视频封面从 0 变成 3.7KB。
4. **大文件警告把文件名挤没了**:`.fileBox` 没有 `flex-wrap`,`flex-basis:100%` 的警告块把文件名压成 0 宽。加 `flex-wrap: wrap` 后文件名/体积/警告各归其位。
5. **导入弹层的主按钮在 812px 高的屏幕上被截在屏幕外**:操作行改 `position: sticky; bottom: 0`。
6. **确认文案里写着 `**没有**`**:`ConfirmDialog` 的 `message` 是纯文本/ReactNode,不解析 Markdown,界面上会露出星号。已改成普通句子。
7. **播放失败/文件丢失时没有出口**:错误态补了「下载文件」(blob 还在但格式不支持时)与「删除这条记录」;<video> 加 `onError`,播放中途失败也进错误态,不再无限转圈。
8. **导入弹层打开期间 store 变化会清空用户已选内容**:初始化 effect 原来依赖 `sessions`,改成只在 `open` 变 true 时从 `useStore.getState()` 取默认值。
9. **"先去记录一次"整页刷新**:`window.location.assign('/log')` → `useNavigate()`。
10. **「已用空间」把整个站点用量当成视频用量**:文案改为「本站已用 X / Y」并加 `title` 说明,同时单独显示「视频文件共 X」。
11. **只按月分组**:补了月 → 日/岩馆两级(`group.ts`,5 条单测),日期用大号展示字,卡片不再重复日期。
12. 杂项:`formatDuration` 原先超过 1 小时会显示成 `75:00`,补了 `h:mm:ss`;`formatBytes` 的 `10.00 GB` 改成 `10 GB`;`importVideo` 里重复的 base64 计算改用 `dataUrlBytes`;删除视频后关闭回看会重算已用空间。

**功能链路实测(Playwright)**
- 导入:选 16KB webm → 存进相册 → IndexedDB 出现该 id、`store.videos` +1、`climbId` 正确、封面 3720B。✅
- 删除:回看 → 删除 → 确认 → 元数据 2→1、IndexedDB 键清空、播放器关闭。✅
- 大文件:210MB 未勾选时"存进相册"禁用。✅
- 控制台:以上所有流程 `PAGEERROR`/`ERROR`/`WARNING` 均为 0。✅
- `npx tsc --noEmit` 0、`npm run build` 通过无 warning、`npm test` 11 文件 152 用例全绿(含 `videoStore` 13、`group` 5、`format` 7)。✅

**主控补充要求 ② 的实测数据(第一轮;第二轮契约 §10.5 后元数据已迁 IndexedDB,见 ③-2)**
- 方法:6 段 720×1280 的 VP8 webm(照片感噪点,偏"最难压"的一端)走真实 `probeVideo`;`thumbDataUrl` 字节 = base64 长度 × 3/4。
- 结果:**平均 3942 B,最大 4047 B,6/6 ≤ 4096 B**。典型落点是 256px 宽 / 质量 0.3。
- 第一轮时 200 条元数据(每条带封面)会让 `localStorage['sendit.v1']` 涨到 1,134,144 字符;主控据此把元数据迁到 IndexedDB(§10.5),该风险已消除。

### ③-2 契约 §10.5 适配(主控 `f22cc73` 之后)

- **`videosReady` 加载态**:相册页在 `videosReady === false` 时显示「正在翻相册…」,不显示「0 段视频」、不显示空状态、隐藏用量/警示,「添加视频」按钮禁用;`AddVideoSheet` 里"是否首次导入"改为 `videosReady && videoCount === 0`,不再把未读回当成"没有视频"。
- **孤儿清理的双层守卫**(数据丢失级):新增 `cleanupOrphansWhenReady(videosReady, validIds)`,① `videosReady=false` 直接返回;② **有效集合为空也直接返回**——因为 `loadVideoMeta()` 读回失败(返回 `null`)时 store 仍会把 `videosReady` 置 `true`、`videos` 为空,此时清理等于删光用户所有视频文件。单测 2 条(不读存储、不删任何键);Playwright 实测:库里放一个无元数据的文件 + 0 条元数据,进相册后文件仍在;加一条元数据后再进,孤儿被正常清理。
- **元数据是否真的落盘**:`importVideo` 现在在 `addVideo` 之后做**读回校验**(`loadVideoMeta` 轮询 0/80/200/400ms),失败再用 `saveVideoMeta` 直接补写一次;仍失败则返回 `metaDurable: false`,弹层回调把结果带给相册页,提示「视频进相册了,但记录没写进手机存储。别急着关页面,先删几段旧的腾点空间。」(全局 `StorageWatcher` 也会弹一次)。
- **补救路径(如实写)**:`metaDurable === false` 时**视频文件已经写进 `sendit-video`**,但元数据只在内存里。正常刷新前导出备份**救不回视频**(契约 10.3:导入不恢复视频);一旦刷新/关闭,元数据消失,该文件会在**下一次**进相册时被孤儿清理删掉。不做"删文件回滚",因为此刻删文件只会让用户白丢一条已选中的视频,留着至少本次会话能看。
- **`AddVideoSheet` 新增可选 props** `defaultSessionId` / `defaultClimbId`(给 E 项入口用),不传时行为与之前完全一致(进行中 → 最近一次);`defaultClimbId` 只在确实属于该次攀岩时才预选。
- 适配后复测:`tsc` 0、`build` 无 warning、`vitest` 11 文件 156 用例全绿;导入 16KB webm → 元数据落 `sendit-video-meta`(`metaRows=1`)、文件落 `sendit-video`、**刷新后视频与封面都还在**;`localStorage['sendit.v1']` 从 1.13M 降到 **48,615 字符**(含 demo 战绩)。

---

### ③-3 T1 复测:孤儿宽限期、空集合、读回失败(第二轮)

- **单测**(`src/lib/videoStore.test.ts`,20 条):宽限期内不删;边界差 1ms 保留、刚好到期删;`storedAt` 未知不删;`videosLoad` 为 `pending` / `failed` 时零调用;`ok` + 空集合时清过期孤儿、留新文件;`ok` 时保留有效 id。
- **真实 IndexedDB 端到端**(esbuild 把 `videoStore.ts` 打成 IIFE,在 Chromium 里跑,脚本在 `/tmp` 不进仓库):
  - 迁移:v1 裸 `Blob` → 打完 v2 后 `getVideoBlob` 仍能读出内容、`getVideoStoredAt` 有值、`ok`+空集合不清它。
  - 时序:`pending` / `failed` → 三个文件全在;`ok`+`keep-old` → 只删 2 小时前的 `old-orphan`,`fresh-orphan` 留着;`ok`+空集合 → 删 `keep-old`、留 `fresh-orphan`;把 `fresh-orphan` 时间改成 2 小时前后,`ok`+空集合 → 删掉。全部符合预期,控制台 0 报错。
- **元数据重试**:用 `indexedDB.open` 打桩让 `sendit-video-meta` 打不开 → 导入后提示「记录没写进手机存储」并出现「再试一次」;恢复后点按钮 → 「记录补存成功了」,读回元数据里能看到该 id;再失败一次后用 `visibilitychange` 触发自动重试 → 同样补存成功(两条 id 都在)。
- 截图:`/tmp/w4-meta-retry.png`(提示 + 再试一次 + StorageWatcher 全局提示)。
- 门禁:`tsc` 0、`npm run build` 无 warning、`npm test` 14 文件 285 用例全绿。

## ④ 契约缺口(需要主控/别的窗口做)

1. **`Settings` 的导出/导入提示**:契约 10.3 要求"设置页与导出提示必须明说备份不含视频文件"。我这边只能在相册/导入弹层说;设置页归主控,请确认是否已加。
2. ~~持久化失败要能被感知~~ → **已由主控 `f22cc73` 解决**(`sendit:storage-error` + `StorageWatcher`);我在 `importVideo` 里另做了元数据读回校验,两层都有。
3. **`VideoClip` 没有 `thumbDataUrl` 的字节预算约束**:契约只写了"压到几 KB"。我在代码里用 4KB 硬上限;如果以后要存更长的预览图,需要契约给个数字。
4. ~~备份 JSON 带封面变大~~ → **已由主控解决**(导出时去掉 `thumbDataUrl`)。
5. **`videosReady` 在元数据读回失败时也会变 `true`**:`loadVideoMeta()` 返回 `null`(IndexedDB 临时打不开/被无痕模式限制)时,store 仍会 `setState({ videos: [], videosReady: true })`。我这边用"有效集合为空就不清理"兜住,但如果后续有窗口在 `videosReady===true` 且 `videos` 为空时做**写操作/覆盖**,仍可能误判。建议 store 区分"读回成功但为空"与"读回失败"两个状态。

---

## ⑤ 已知问题(诚实)

- ~~200 条时 localStorage 接近一半~~ → **契约 §10.5 后元数据迁到 IndexedDB,`sendit.v1` 回到约 48K 字符**;封面不再进 localStorage。视频元数据现在和文件一样,只有 IndexedDB 一份(内存是镜像)。
- **孤儿清理按宽限期清理(5 分钟)**:`videosLoad === 'ok'` 时,有效集合为空也可以清(用户删光视频后的残留文件会被回收);但**写入不到 `ORPHAN_GRACE_MS`(5 分钟)的文件一律不删**,所以刚被删记录的文件最多再留 5 分钟,空间不会立刻回落。`videosLoad !== 'ok'`(读回中/读回失败)时仍然一个都不删。
- **写入时间未知的老记录永不自动清理**:`storedAt` 为 `null` 时保守跳过。v1→v2 迁移会把老文件的 `at` 记成升级时刻,所以正常升级后不会有这种记录;只有写入时间被外部改坏/丢失才会命中。
- **`metaDurable === false` 的会话**:视频文件在盘上、记录只在内存,刷新后记录丢失,文件会在下次进相册时按孤儿清掉(受宽限期约束)。相册页会显示带「再试一次」的提示,并在页面重新可见 / 回到前台时自动重试;自动重试成功/失败都会更新提示。
- **多标签页 + 元数据写失败 > 5 分钟**:另一个标签页的元数据一直没落盘、文件写入又超过宽限期时,本标签页按 `ok`+空集合清理仍会删掉那个文件(内存记录还在,刷新后丢)。这是「宽限期 + 空集合可清」换来的取舍,概率很低。
- **写放大没解决(选做项未做)**:每次 `videos` 变化都会把整份数组(含所有封面)重写进 `sendit-video-meta`,条数多时是 O(n) 写。
- **分页不是虚拟化**:一次 24 条、`IntersectionObserver` 增量加载,200 条滚动实测不卡;但如果做到 1000 条,需要真虚拟列表。
- **封面全都不合格时没有封面**:极端噪点/格式怪异时 `probeVideo` 返回 `undefined`,卡片显示岩点占位。这是设计内的降级,但用户会看到"没有封面"。
- **时长读不到**:无 duration 元数据的 webm/录屏 `durationSec` 为空,卡片不显示时长角标(实测生成器产出的 webm 都是这样;手机拍的 mp4/mov 正常情况下有)。
- **删除时文件删失败会被吞掉**:先把元数据删了,文件留给下次进相册的 `cleanupOrphans` 兜底;期间 `estimateUsage` 仍算着它,用户可能觉得"删了空间没降"。
- ~~`cleanupOrphans` 多标签页竞态~~ → **已由写入时间 + 5 分钟宽限期解决**:另一个标签页刚 `putVideo`、还没 `addVideo` 的文件不会再被误删。
- **宽限期依赖设备时钟**:如果系统时间被往回调,`now - at` 可能一直是负数,孤儿会长期不被清理(不会误删,只是不回收)。
- **空间警示统计的是整个站点**:包含战绩、徽章图等,不是"视频占了多少"(视频合计单独显示在下面)。
- **`requestPersistence()` 在写入之后调用**:如果浏览器要用户手势才给持久化,首次导入这一下可能拿不到(会走"添加到主屏幕"的温和提示)。顺序是刻意的——先保证视频存进去。
- **播放器全屏 `z-index` 从 1000 降到 900**:如果以后有页面用了 900 层级,需要再对一次。Toast(1000)现在能盖住播放器,这是想要的。
- **没有转码/压缩**:按任务书不做。>200MB 只提示,不阻止。

---

## ⑥ 还可以更好的 3 件事

1. **封面单独存,别整份元数据每写一次都带 200 张图**:现在每次 `videos` 变化都会把整份数组(含所有封面)重写一遍 IndexedDB;条数多时是 O(n) 写放大。把封面拆成按 id 的单条记录、或按需懒加载,能显著降低写入开销。
2. **把封面和元数据分开存**:现在每次 `videos` 变化都把整份数组(含封面)重写一遍;封面拆成按 id 的单条记录后,导入一条视频只写一条,200 条时写入量从 MB 级降到 KB 级。
2. **`cleanupOrphans` 加宽限期**:只在"文件写入超过 N 分钟且无元数据"时才删,消掉多标签页竞态;顺便在删除失败时给用户一句"文件还在,下次进相册会自动清掉"。
3. **相册加"按线路/难度"第二视角 + 播放进度**:现在只有时间线。对攀岩者,"这条 V5 我磨了三次"的多段视频放在一起比按月更有用;播放器里记住上次看到的位置,回看长视频体验会好很多。

---

## ⑦ 真机待验清单(**都没有 iOS 真机,以下全部未验证,需真机**)

| # | 项目 | 为什么只能在真机验 |
|---|---|---|
| 1 | `<input type="file" capture="environment">` 是否直接调起相机、iOS 上是拍照还是录像 | 桌面 Chromium 的 `capture` 是空操作 |
| 2 | `navigator.canShare({ files })` / `navigator.share({ files })` 分享视频到相册/微信 | 桌面无分享面板;iOS 版本差异大 |
| 3 | `navigator.storage.persist()` 实际返回值、是否被静默拒绝 | 桌面 headless 一律 false |
| 4 | 存储被系统清理(长期不打开 / 未添加到主屏幕)后的表现 | 只能等系统触发;预期是"文件丢失"错误态 |
| 5 | `playsInline` 是否真的避免强制全屏;竖屏视频是否被旋转 | iOS Safari 特有 |
| 6 | IndexedDB 配额上限、大文件(200MB+)写入是否被中断、`QuotaExceededError` 是否按预期归类 | iOS 配额策略与桌面不同 |
| 7 | HEVC/`.mov` 视频的封面截取与播放兼容性 | 依赖系统解码器 |
| 8 | 相册页 200 条在真机上的滚动帧率 | 桌面不能代表 iPhone |
| 9 | 从系统相册选视频时 `File.type` 是否为空、`file.name` 是否可用 | iOS 有时给空 type/无意义文件名 |
| 10 | 「添加到主屏幕」后 persisted 是否变为 true | 与 PWA 安装状态相关 |

---

## ⑧ E 项:希望主控接的两个入口(本窗口未改别人的页面)

**`SessionDetail`(这次攀岩的视频)**
- 位置:线路列表**下方**、操作区上方,一条横向胶片条(高 ~140px,横向滚动)。
- 内容:每段视频一张拍立得缩略图(复用相册卡片样式,小一号)+ 时长角标;末尾一张虚线框「+ 拍一段」。
- 交互:点缩略图直接打开 `VideoViewer`(props:`clip` / `onClose`);点「+ 拍一段」打开 `AddVideoSheet` 并把 `sessionId` 预置为当前 session(`AddVideoSheet` 已支持可选 `defaultSessionId` / `defaultClimbId`,直接用即可)。
- 展示范围:契约规定 `climbId` 是视频↔线路关系,所以**不解构到线路行里**,统一在线路列表下方展示,线路名作为卡片副标题。

**`Log` 页(记录时顺手拍)**
- 入口:底部操作区右侧加一个次级按钮「拍一段」,只在 `activeSessionId` 存在时出现;点击打开 `AddVideoSheet`(`defaultSessionId = activeSessionId`,`defaultClimbId = 刚保存的线路 id`)。
- 保存线路成功的那一刻是唯一有 `climbId` 的时机,建议放在"完攀/未完成"反馈之后,用一个轻量 toast 式的「+ 拍下这条」,而不是塞进主流程,避免打断 ≤3 次点击/条的目标。

---

## 附:如何复现自测

```bash
export PATH=$HOME/.local/node/bin:$PATH
cd ../sendit-w4
npx vite --port 5104 --host 127.0.0.1 &
python3 docs/tools/shot.py http://127.0.0.1:5104/videos /tmp/v.png empty
```
构造带封面的数据:在控制台用 `canvas.captureStream() + MediaRecorder` 生成 blob,或直接 `useStore.getState().addVideo({...})` 塞元数据(封面给一个 data URL)。
