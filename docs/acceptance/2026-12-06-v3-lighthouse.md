# V3 · Lighthouse / axe 复测(2026-12-06)

**范围**:`v2-dev`(含 V3 W1–W4)构建产物 · `vite preview` 本地端口 5200
**工具**:Lighthouse 13.7.0(CLI 默认移动端模拟)· axe-core 4.14.1 · Chromium 1255
**数据**:Lighthouse 使用种子 profile(`/tmp/lhprof`)预先 `loadDemo()`,27 场 / 305 条线路;axe 同一份演示数据。

## Lighthouse

| 路由 | 性能 | 无障碍 | 最佳实践 | SEO |
|---|---|---|---|---|
| `/`(首页) | **96–98**(3 次) | 100 | 100 | 91 |
| `/stats` | 94–99 | 100 | 100 | 91 |
| `/badges` | 99 | 100 | 100 | 91 |
| `/history` | 99 | 100 | 100 | 91 |
| `/session/:id` | 98 | 100 | 100 | 91 |

- 首页 FCP/LCP ≈ 1.36s,TBT 151–221ms,CLS 0.007。
- SEO 91 的唯一扣分是 `robots.txt` 不合法:`vite preview` 对 `/robots.txt` 回退到 `index.html`。部署侧补一份 robots.txt 即可,不影响应用。
- 空数据态(未 seed)复测:首页 97、数据 99、徽章 100、历史 95、场次 100。

## axe

`/` `/history` `/stats` `/badges` `/report/2026-12` `/insights` `/session/:id` `/settings`
8 条路由 **0 violations**,0 控制台报错。

## 本轮顺带修复

1. **热力图空格子 `aria-prohibited-attr`**(63 处):`aria-label` 只挂在 `role="button"` 的可点格子上,其余空格子 `aria-hidden`。
2. **战报缺少地标**:全屏战报根节点补 `role="region" aria-label="月度战报"`。
3. **首页样式表被旧版覆盖**(回归):`d61d0cf` 合并对比度分支时 `Home.module.css` 取了旧版,新版 JSX 对应的 396 行样式全丢,首页退化为无样式文本。已从 `f29a87e` 恢复,首页性能随之从 85 回到 96–98。

## 未覆盖

- 真机 iOS Safari / Web Share / 震动 / 安全区
- 安装态 PWA 的 Lighthouse 复测(桌面 Chromium 安装/离线此前已测)
- `/calendar` `/videos` `/log` `/dev/ui` 的 axe 全量(matrix 本轮只扫 8 条主路由)

---

# 追加:剩余验收项(2026-12-06 晚)

## axe 全量矩阵

12 条路由 + 5 个弹层,均带演示/种子数据:

`/` `/history` `/log` `/stats` `/badges` `/calendar` `/videos` `/insights` `/settings` `/session/:id` `/report/:ym` `/dev/ui`
+ 徽章详情 Sheet、战报海报工作台、场次线路编辑、视频播放层、本场分析 Sheet。

结果:**0 violations**。修复项:

- 海报工作台 4 条:模板文字对比度 2 处(t2SecHeadInv 3.77→纸白实色、t3RouteLabel 4.2→5.76)、重复 banner/contentinfo 地标(模板与工作台内 `header/footer` 改 `div`)。
- 海报预览加 `role="img" aria-label="海报预览"`,读屏不再逐句念模板文字。
- 提交:`98438d9`。

## PWA

- Service Worker:`navigator.serviceWorker.ready` → `activated`,scope `/`。
- Manifest:`SEND IT. 岩记` / `SEND IT.` / `display: standalone` / `start_url: /` / 4 个图标(192、512、maskable-512、svg)全部 200。
- Chromium CDP `Page.getInstallabilityErrors` → `[]`(可安装);`Page.getAppManifest` 无错误。
- 离线(`context.set_offline(true)`):`/`、`/stats`、`/badges` 均可打开并渲染,控制台只有资源请求失败的预期报错。

## Web Share / 震动 / 安全区(Chromium 内模拟)

- 海报分享:`navigator.share` 收到 1 个 PNG 文件(`sendit-2026-12-sticker.png`,305KB),toast「已分享」。
- 视频分享:`navigator.share` 收到 1 个 `video/mp4` 文件。
- 分享不可用回退:移除 `navigator.share/canShare` 后,点击「分享」触发下载 `sendit-2026-12-sticker.png`。
- 震动:记录一条 FLASH,`navigator.vibrate` 收到 `[10, 40, 10]`。
- 安全区:注入 `--safe-t: 47px` / `--safe-b: 34px` 后,`main` 底部内边距 94→128px,记录面板保持在底部导航之上,无遮挡。

## 仍无法在本机完成

- **真机 iOS Safari**:WebKit 二进制已下载,但主机缺 `libgtk-4.so.1`、`libpango` 等系统库,`playwright webkit` 无法启动;需要真机或带 GUI 依赖的环境。
- **iOS 安装态 / 独立窗口**:同上。
