# 部署说明(方案 A:Cloudflare Pages 或 Vercel)

纯静态站,无后端。产物目录 `dist/`,构建命令 `npm run build`。

## 必须设置
- Node 版本 22(项目在 Node 26 上 npm 会崩)
- 构建命令:`npm run build`;输出目录:`dist`
- `SITE_URL`(无尾斜杠)用来生成微信/小红书分享卡片里的绝对图片地址。已在 `vite.config.ts` 里写了默认值 `https://sendit.youmimi060917.workers.dev`,换自定义域名时改默认值,或在 Cloudflare 的 **Build** 变量里设 `SITE_URL` 覆盖。
- Node 版本由仓库根目录的 `.node-version`(22)决定,不用在控制台再设 `NODE_VERSION`。

## 已备好的配置
- `wrangler.jsonc`:Cloudflare 的 SPA 回退(`not_found_handling: single-page-application`);`public/_headers`:缓存头
- `vercel.json`:Vercel 的同等配置
- 缓存策略:字体/带指纹资源一年强缓存;`index.html`、`sw.js`、`manifest` 不缓存(否则发版后手机拿旧版)

## 部署后在手机上验证
1. iOS Safari 打开 → 分享 → 添加到主屏幕:图标应是品牌图标(180×180 PNG)
2. 从主屏幕打开:应全屏无地址栏
3. 记一条完攀:震动(iOS Safari 不支持 vibrate,属预期)与徽章弹层
4. 月报 → 生成海报 → 分享:应唤起系统分享面板
5. 开飞行模式再打开:已访问过的页面可用
6. 把链接发到微信/小红书:应出现带 SEND IT. 的分享卡片

## GitHub Pages(第二个入口,国内通常比 workers.dev 好访问)

- 地址:`https://youmimier.github.io/sendit/`。与 Cloudflare 并存,互不影响。
- 工作流:`.github/workflows/pages.yml`,推送到 `main` 时自动测试、构建、发布;也可在 Actions 页手动运行。
- 子路径靠环境变量 `BASE_PATH=/sendit/` 注入(`vite.config.ts` 的 `base`、路由 `basename`、PWA 的 `start_url`/`scope` 都跟着变)。不设时是根路径,Cloudflare 构建不受影响。
- Pages 没有 SPA 回退,构建后把 `index.html` 复制成 `404.html`,深链接(如 `/sendit/history`)刷新时由前端路由接管。
- 前提:仓库是公开的(私有仓库的 Pages 需付费),并在 Settings → Pages → Source 选 **GitHub Actions**。
- 本地模拟:`BASE_PATH=/sendit/ SITE_URL=https://youmimier.github.io/sendit npm run build`,再用能把 404 回退到 404.html 的静态服务器测。
- 注意:同一份数据存在浏览器的 localStorage / IndexedDB 里,**按域名隔离**。换到 github.io 的地址等于一个全新的本地库,旧地址里的记录要先「导出备份」再到新地址导入。视频文件不在备份里,不会跟过去。
