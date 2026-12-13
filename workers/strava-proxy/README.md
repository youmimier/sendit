# MiGo 香蕉派 · Strava OAuth 云同步代理（Cloudflare Workers）

免费托管在 Cloudflare Workers（每日 10 万次请求免费额度），安全存放 `STRAVA_CLIENT_SECRET`，为网页端提供「一键授权 Strava + Token 自动续期」，从而免装原生 App 也能把 Apple Watch / 佳明 / 高驰 / 华为 / 小米手表的数据全自动同步进 MiGo。

## 3 分钟部署步骤

1. 打开 [Strava API 应用后台](https://www.strava.com/settings/api) 创建一个应用：
   - **Authorization Callback Domain**：填你部署后的 Worker 域名（如 `migo-strava-proxy.<你的子域>.workers.dev`）
   - 记下 **Client ID** 和 **Client Secret**
2. 在本目录配置密钥并发布：
   ```bash
   cd workers/strava-proxy
   npx wrangler login
   npx wrangler secret put STRAVA_CLIENT_ID
   npx wrangler secret put STRAVA_CLIENT_SECRET
   npx wrangler deploy
   ```
3. 把部署输出的 Worker 地址（如 `https://migo-strava-proxy.xxx.workers.dev`）粘贴到 MiGo 的「运动 → Strava 云同步」里，点 **「一键授权绑定 Strava」** 即可。
