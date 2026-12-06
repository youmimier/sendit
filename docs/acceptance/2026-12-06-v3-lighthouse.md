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
