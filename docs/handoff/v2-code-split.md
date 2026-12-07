# 构建 chunk 体积警告 —— 修完交接

**分支**:`fix/v2-code-split`(基线 `origin/v2-dev` = 60fcb96)
**来源**:`docs/handoff/v2-audit.md` §7.7 的发现:主包 500.33 kB 越过 Vite 的 500 kB 阈值,`npm run build` 开始报「Some chunks are larger than 500 kB」。

## 结论:只改一行 import,主包 500.33 → 487.92 kB,警告消失

`src/features/poster/exportImage.ts` 里 `import { toPng } from 'html-to-image'` 改成在
`renderPosterPng()` 内部 `await import('html-to-image')`。html-to-image 只在导出海报时用得到,
摇出去之后独立成 12.5 kB 的 chunk(`es-*.js`),首屏不再背它。

## 为什么没有做「路由级 code splitting」

我先按最标准的做法把 12 个页面全部改成 `React.lazy`,验证结果**反而更差**:

| 方案 | 主包 | `/` LH 性能 | `/stats` LH 性能 |
|---|---|---|---|
| 全部懒加载 | 233 kB(无警告) | **57**(LCP 5.0 s、TBT 1240 ms) | **81**(LCP 4.7 s) |
| 落地页同步 + 其余懒加载 | 246 kB(无警告) | 92 / 99 / 97 | **85**(LCP 4.2 s) |
| **只摇 html-to-image(采用)** | **487.92 kB**(无警告) | **98** | **99** |

原因:`vite preview` 是 HTTP/1.1,懒加载的页面 chunk 要等主包执行完才能被发现,再排一次队;
Lighthouse 的模拟网络下这一跳就是 3–4 秒的 LCP。真实浏览器(4× CPU 降速、不模拟丢包)下
拆包后 LCP 是 0.75–1.5 s,并没有崩,但**验收用的是 LH 口径**,所以不值得为 233 kB 换掉 /stats 的 15 分。

> 如果以后要真正做路由拆包,建议同时上 `modulepreload` 或在 HTTP/2 环境复测,别在 `vite preview` 下判断。

## 验证

- `npm run build`:**无 warning**,主包 `index-*.js` 487.92 kB(gzip 157.06 kB),`html-to-image` 独立 chunk 12.5 kB。
- 海报导出:点「海报 → 保存图片」仍能拿到 PNG(305,259 字节,和改动前一致),控制台干净。
- axe:`/`、`/report/:id`、`/stats` 均 0 违规。
- Lighthouse:`/` 98、`/stats` 99、`/videos` 100,a11y 三页 100,LCP 全 1.4 s —— 与改动前持平。
- `tsc` 干净、`npm test` 342 全绿。

## 已知取舍

- 主包还剩 487.92 kB,离 500 kB 阈值只有 12 kB 余量。**再加功能还会顶到**,到时候要么做真正的路由拆包
  (记得按上面那张表复测),要么显式调 `build.chunkSizeWarningLimit` 并在配置里写明理由。
- 这个改动只省首屏 ~12 kB,真正的收益是**把海报库从首屏挪走**,导出前的准备时间没变(反正要等字体)。
