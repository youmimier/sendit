# V2 · W4 任务书 — 攀岩视频:存储层 + 相册 + 回看 + 分享

**先读**:`docs/ROADMAP-V2.md`(第 3 节视频风险)、`docs/CONTRACTS.md`(**第 10 节 V2 增补契约,已冻结**)、`docs/QUALITY.md`。
**分支**:从最新 `main` 拉新分支:`git worktree` 里 `git fetch && git checkout -b feat/v2-video main`(旧的 `feat/w4-report` 已并入 main,不再用)。
**你的目录(只能动这些)**:`src/lib/videoStore.ts`(+ 测试)、`src/features/video/`、`src/pages/Videos/`(整页替换占位)。
**不要动**:`types.ts`、`store/index.ts`、`routes.tsx`、`BottomNav`、别的页面。缺 API → 写进交接文档提需求。
**新增依赖前先告知主控。** 本任务**不需要**任何新依赖。

## 背景:为什么这块风险最大
- 视频文件很大,**不能放 localStorage**;文件本体存 IndexedDB,元数据存 store(`VideoClip`,已定义)。
- iOS Safari 对网站存储有上限,且久不打开的站点数据可能被清。你的设计要对这件事诚实,不能让用户以为视频永远在。
- 备份 JSON **不含视频文件**(契约 10.3)。用户换手机视频回不来,界面必须说清楚。
- 本阶段**不做**转码/压缩、**不做**云端上传、**不做**视频内容识别。

## 任务清单

### A. 存储层 `src/lib/videoStore.ts`(必须最先完成,单独提交,带单测)
- 用原生 IndexedDB(不引入库)。库名 `sendit-video`,一个 object store 存 Blob,key = `VideoClip.id`。
- API(签名自行定,但至少覆盖,并写进交接文档):
  `putVideo(id, blob)` · `getVideoBlob(id)` · `deleteVideo(id)` · `listStoredIds()` · `estimateUsage()`(用 `navigator.storage.estimate()`,不支持时返回 null 而不是抛错)· `requestPersistence()`(`navigator.storage.persist()`,不支持时安全返回 false)
- **孤儿清理** `cleanupOrphans(validIds: Set<string>)`:删掉 IndexedDB 里有文件、但 store 里没有元数据的条目(例如用户删了整次攀岩、或导入备份后)。必须有单测。
- **写入顺序**(契约要求):先 `newVideoId()` 取 id → `putVideo` 成功 → 再 `store.addVideo`。写文件失败不得留下元数据;元数据写失败要回滚删文件。
- 所有失败要抛出**可识别的错误类型**(如配额满、不支持、被无痕模式禁用),UI 层据此给人话提示。
- 测试环境是 node:用内存假实现或 `fake-indexeddb` 之外的手写 mock(**不要新增依赖**);重点测:写入顺序/回滚、孤儿清理、配额错误、不支持环境。

### B. 导入视频 + 挂接 `src/features/video/`
- 入口 1:从相册页「添加视频」,用 `<input type="file" accept="video/*">` 选已有视频(手机上会弹出系统相册/相机)。
- 入口 2(可选加分):`capture` 属性直接调起相机。
- 选完要选「这是哪次攀岩」(默认:进行中的那次,没有则最近一次,再没有则提示先去记录)和可选「哪条线路」。
- 生成封面:用 `<video>` + `<canvas>` 截一帧,压成几 KB 的 data URL 存 `thumbDataUrl`;截不出来(格式不支持)时用占位封面,**不能因此导入失败**。
- 读取 `durationSec`;读不到就留空。
- **体积提示**:单个文件 > 200MB 时先提示「视频很大,会占用手机存储」,让用户确认。
- 导入中有进度/禁用态,不允许重复点击产生重复视频。

### C. 相册页 `/videos`(整页替换 `ComingSoon` 占位)
- **自动整理**:按月 → 按日期/岩馆分组(复用 `store.sessions` 的 gym/date),不要让用户手动建相册。
- 视觉:**不许像手机相册的灰格子**。撞色拍立得/胶片条风格,每个视频是一张带胶带的贴纸照片,日期用大号展示字,时长做角标。风格参考 `/history` 的票根卡与 `/badges`。
- 空状态要有个性(PLAN.md 的文案语气);0 条、1 条、200 条都不破版,**200 条滚动不卡**(懒加载封面、虚拟化或分页,自选方案,写进交接)。
- 顶部显示「已用空间」(来自 `estimateUsage`,不支持就不显示);接近上限时(≥80%)显示警示贴纸。
- 首次导入视频时调用 `requestPersistence()`,并用人话说明为什么(防止系统清理);拿不到持久化时,**温和提示**「把岩记添加到主屏幕会更安全」。

### D. 回看 + 分享 + 删除
- 点击封面进入回看:全屏黑底播放器(原生 `<video controls playsinline>`),显示它属于哪次攀岩、哪条线路(可点击跳 `/session/:id`)。
- **iOS 注意**:`playsinline` 必须有,否则会被强制全屏;`URL.createObjectURL` 用完要 `revokeObjectURL`,**切视频/关闭时释放**,否则内存泄漏。
- **分享**:优先 `navigator.share({ files })`(先用 `navigator.canShare({ files })` 判断);不支持时降级为下载。体积很大时给提示。
- **删除**:二次确认(用 `@/ui/ConfirmDialog`),同时删文件和元数据;文案要说明「删了就找不回来,备份里没有视频」。
- 视频无法播放(格式不支持/文件丢失)时要有人话错误态,并提供「删除这条记录」的出口,不能白屏或无限转圈。**文件丢失**指:元数据还在、IndexedDB 里没有文件。

### E. 在现有页面里露出视频(最小改动,需和主控确认后再做)
- **本项只写方案,不要自己改别人的页面**:在交接文档里写出你希望 `SessionDetail` 如何展示这次攀岩的视频、`Log` 页如何加「拍一段」入口,主控来接。

## 验收
- vitest 全绿(含存储层新增单测);`npx tsc --noEmit && npm run build` 通过,无 warning。
- 375×812 与 390×844 下无横向溢出,触摸目标 ≥ 44px。
- 截图:**空 / 3 条 / 构造 100+ 条**三种状态各一张,加回看页、删除确认、空间警示各一张。构造数据用元数据 + 假 Blob,不要真传大文件进仓库。
- **真机缺口必须如实写**:你没有 iOS 真机,以下只能写「未验证,需真机」,**不许写成已通过**:iOS Safari 的 `capture`、`navigator.share({files})`、`storage.persist()` 的实际行为、存储被系统清理。
- 交接文档 `docs/handoff/v2-video.md`:做了什么 / 对外暴露的函数与组件 / **自测记录(哪些图、发现并修了什么)** / 契约缺口 / 已知问题(诚实)/ 还可以更好的 3 件事 / **真机待验清单**。

## 预算意识(这一阶段 token 额度有限)
- 先做 A 并提交、通知主控,再做 B、C、D。不要一次铺开。
- 截图要克制:每个页面状态一张,合并成联系图看,别反复整页截。
- 卡住超过两轮就写进交接文档并停下来问,不要空转。
