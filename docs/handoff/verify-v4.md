# V4 Phase 1 验收记录(主控独立复验)

- 分支:`feat/v4-redesign` @ `d739333`(基于 `origin/v2-dev`,已合最新基线)
- 合并:`v2-dev` `ddfe38c`
- 复验方式:从 `origin/feat/v4-redesign` 新建干净 worktree,不信任执行窗口的本地状态
- 结论:**通过,已合并**

## 1. 门禁

| 项 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 17 文件 357 用例全绿 |
| `npm run build` | 主包 **488.62 kB**,无 chunk warning;`/me` 4.15 kB、`/settings` 10.44 kB 独立 chunk |
| 合并后 `v2-dev` `ddfe38c` | 同上,全绿 |

拆包方式:`routes.tsx` 里 `MePage` / `SettingsPage` 改 `lazy` + `Suspense`,未动 `chunkSizeWarningLimit`。

## 2. 浏览器实测(生产构建,375×812)

| 验收点 | 结果 |
|---|---|
| 直达 `/me`、`/settings` | 正常渲染,无白屏,横向溢出 0 |
| 底部导航「我的」→「数据备份」 | 到 `/me` → `/settings#backup`,`#backup` 块滚到视口内(top 158) |
| R3-C 导出弹层 | 有数据时点「导出 JSON」→「备份文件已导出」+「复制 JSON」;空数据时按钮 disabled(原有行为) |
| 404 兜底 | `/data`、`/foo/bar` 仍走中文兜底页 |
| 子路径 | `BASE_PATH=/sendit/` 构建 + 子路径服务:`/sendit/me`、`/sendit/settings` 懒加载 chunk 正常,`/sendit/data` 走兜底,控制台 0 |
| 控制台 | 上述路由 0 error / 0 warning |

## 3. 视觉抽查

首页、历史、徽章、我的、数据、设置、记录页(开始/进行中)截图确认:换色板、字号阶梯、2px 描边、暖米白面板一致;记录页开始页标题 40px、岩馆 chips 正常;进行中顶栏/战绩格/录入面板统一。

## 4. 已知问题(不阻塞)

- 徽章卡英文名在 375 宽下用 `text-overflow: ellipsis` 截断(`FLASH HAT-TRICK` → `FLASH HAT-TR…`)。三列卡片的单行标签,属有意取舍;若要修,建议缩短英文名或允许两行。
- 旧荧光绿判据(`visual-verify.py` 按 `#C6FF00` 统计)随换色板失效,**需按 `#B5F51A` 重定基准或改人工目测**,未在本轮处理。
- 设置页橙色印章与撕纸边未收敛(不在五页范围)。
- 未在 iOS 真机验证。

## 5. 截图

`/tmp/v4-.png`、`/tmp/v4-history.png`、`/tmp/v4-badges.png`、`/tmp/v4-me.png`、`/tmp/v4-stats.png`、`/tmp/v4-settings.png`、`/tmp/v4b-log-start.png`、`/tmp/v4b-log-active.png`、`/tmp/v4c-backup.png`。
