import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// 分享预览(og:image 等)要求绝对地址。默认用线上地址;换自定义域名时改这里,或构建时设环境变量 SITE_URL 覆盖
const DEFAULT_SITE_URL = 'https://sendit.youmimi060917.workers.dev';
const SITE_URL = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '');

// 部署在子路径时(如 GitHub Pages 的 /sendit/)用 BASE_PATH 覆盖;默认根路径,Cloudflare 不受影响
const rawBase = process.env.BASE_PATH || '/';
const BASE = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base: BASE,
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    {
      name: 'site-url-html',
      transformIndexHtml: (html: string) => html.replaceAll('%SITE_URL%', SITE_URL),
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'],
      manifest: {
        name: 'MiGo 香蕉派',
        short_name: 'MiGo香蕉派',
        description: '全能运动俱乐部：攀岩 · 跑步 · 健身 · 骑行 · 徒步 · 游泳',
        theme_color: '#F5F4F0',
        background_color: '#F5F4F0',
        display: 'standalone',
        orientation: 'portrait',
        start_url: BASE,
        scope: BASE,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // 不把 index.html 放进 CacheFirst 预缓存：在线永远优先拉取最新 HTML（彻底解决手机/微信不更新与旧 chunk 404），离线再回退缓存
        globPatterns: ['**/*.{js,css,svg}'],
        globIgnores: ['**/index.html', '**/404.html'],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'sendit-pages',
              networkTimeoutSeconds: 8,
              fetchOptions: { cache: 'no-cache' },
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
          { urlPattern: /\/fonts\/.*\.woff2$/, handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 } } },
        ],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
