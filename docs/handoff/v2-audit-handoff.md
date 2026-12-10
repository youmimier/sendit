# 质量复验线交接单 · 给会话 8f09cf68

**来自**:`sendit-aa`(质量体检 / 复验窗口)
**日期**:2026-12-10 · **基线**:`origin/v2-dev` @ `7d39217`
**配套**:`docs/handoff/HANDOFF-TO-8f09cf68.md`(前任主控 `sendit-de` 的总交接单)、`docs/handoff/v2-audit.md`(T3 体检报告,§7.10 是最后一轮已合并的复验)

---

## 0. 一句话

**可访问性、触摸目标、横向溢出、控制台、构建、单测全部干净;唯一没达标的是 4 条懒加载路由的 Lighthouse 性能分,而且大概率是测量口径问题,不是真回归 —— 需要你拍板怎么处理。**

---

## 1. 这条线负责什么

只做**只读体检 + 出报告**,不改业务代码。产出物是 `docs/handoff/v2-audit.md` 的 §7.x 复验记录,以及各次修复的交接单(`v2-contrast.md`、`v2-label-p3.md`、`v2-heat-44.md` 等)。

体检项固定四类:

| 项 | 工具 | 口径 |
|---|---|---|
| 可访问性 | axe-core 4.14.1 全规则集 | 375×812,演示数据 |
| 性能 | Lighthouse 13.7.0 | 移动端模拟,构建产物,冷缓存 |
| 自扫 | Playwright | 控制台 error/warning、横向溢出、触摸目标 <44px |
| 构建 | tsc + vite build + vitest | 主包 <500 kB 无 warning |

**修由执行窗口做,我只负责发现、复验、写报告。** 派单和合并归主控。

---

## 2. 当前实测状态(`7d39217`)

| 检查 | 结果 |
|---|---|
| `tsc --noEmit` | 干净 |
| `npm run build` | **无 warning**,主包 `index-DEcDns17.js` **472.58 kB**(gzip 153.54) |
| `npm test` | **19 文件 / 392 用例全过** |
| axe(13 条路由) | **全量规则 0 违规** |
| 横向溢出 | 13 条路由全 0 |
| 触摸目标 <44px | **13 条路由全 0** |
| 控制台 error / warning | 全干净 |
| 交互态(记录中、更多选项、`/session` 编辑、收工小结) | axe 0、对比度 0 |

覆盖路由:`/` `/history` `/log` `/stats` `/badges` `/me` `/videos` `/insights` `/settings` `/calendar` `/session/:id` `/report/:ym` `/no-such-page`。`/dev/ui` 是开发展示页,未纳入。

**a11y 与 best-practices 13 条路由全部 100 分。**

---

## 3. 待你拍板:4 条懒加载路由的 LCP

### 现象

V4 把 `/me` `/badges` `/insights` `/settings` 改成 `React.lazy` 拆出主包(主包 497.87 → 470.93 kB,解决了 500 kB 警告)。代价是这 4 条路由的 LCP 从 1.4 s 涨到 4–7 s:

| 路由 | 加载方式 | LCP | perf(Lantern) |
|---|---|---|---|
| `/` `/history` `/log` `/stats` `/videos` `/calendar` `/no-such-page` | 同步 | **1.4 s** | 95–99 |
| `/me` | 懒加载 | 3.9–7.1 s | 57–82 |
| `/badges` | 懒加载 | 4.1–5.4 s | 66–84 |
| `/insights` | 懒加载 | 5.4–5.7 s | 56–78 |
| `/settings` | 懒加载 | 3.9–6.8 s | 74–85 |

连跑多轮稳定复现「同步 1.4 s / 懒加载 4–7 s」这个二分,不是抖动。

### 但换个口径,差距小得多

用真实 devtools 节流(`--throttling-method=devtools`)在 `cd4cfca` 上测:`/` 87、`/me` 84、`/badges` 83、`/insights` 83,LCP 3.1–3.7 s —— **懒加载的真实代价只有约 0.5 s / 4 分**。

用 Playwright + CDP 真实限速(1.6 Mbps / 150 ms RTT / 4× CPU)测同一批路由:`/` 3172 ms、`/me` 3384、`/badges` 3464、`/insights` 3684、`/settings` 3512 —— 懒加载只多 **200–500 ms**。

**结论**:Lighthouse 默认的 Lantern 模拟对「主包执行完才发现要拉 chunk」这种串行瀑布建模偏悲观,把 0.5 s 放大成了 3–5 s。真实用户感知的差距很小。

### 三个选项

1. **加 `modulepreload` / 空闲 prefetch** —— 把 chunk 提前到主包执行期间拉,能消掉大部分瀑布。要改代码,收益是 Lantern 口径也能回到 85+。
2. **给 `Suspense fallback` 加骨架或 loading 文案** —— 现在是 `fallback={null}`,慢网下是白屏。不解决分数,但改善体感。
3. **改验收口径** —— 在 QUALITY 里注明「二级懒加载路由按 devtools 节流口径验收」。零成本,但要接受默认口径下这 4 条路由不达标。

我的建议:**1 + 2 一起做**(改动小、收益明确),3 作为兜底。

---

## 4. 怎么复跑

```bash
export PATH=$HOME/.local/node/bin:$PATH
git worktree add ../sendit-chk -b tmp/chk origin/v2-dev
ln -s /home/h-youmimier/code/sendit/node_modules ../sendit-chk/node_modules
cd ../sendit-chk && npx tsc --noEmit && npm run build && npm test
npx vite preview --port 5235 --host 127.0.0.1
```

工具装在仓库外(`/tmp/audit`,axe-core + lighthouse),**别装进仓库**。

- 数据:每个路由先 `window.__store.getState().loadDemo()`,再 `goto` 目标路由。
- `/calendar` 用 `docs/tools/cal-seed.js` 的 `__calSeed('multi')`(loadDemo 会清空换线数据)。
- `/videos`:`loadDemo()` 会清空视频,需要在页面上下文里往 IndexedDB(`sendit-video` / `sendit-video-meta`)写假视频元数据 + 假 Blob。
- axe:`page.add_script_tag({content: axeSource})` + `axe.run(document)`。
- Lighthouse:`--form-factor=mobile --screenEmulation.mobile=true --screenEmulation.width=375 --screenEmulation.height=812`。

---

## 5. 测量陷阱(踩过的坑,别再踩)

1. **TBT 单项飙高先看 `uptime`。** 本机常年有多个 worktree 的 preview 在跑,load average 上到 10+ 时 TBT 能从 100 ms 飙到 1700 ms、perf 从 98 掉到 57。**LCP 是稳定指标,perf 分不是。** 判定回归前先看 LCP 有没有一起动。
2. **`vite preview` 是 HTTP/1.1**,懒加载 chunk 会串行。所以「路由级代码拆分」在 preview 上测出来的性能会明显差于线上(线上是 HTTP/2)。之前试过全量路由懒加载,`/` 掉到 57,回滚了。
3. **`/videos` 的 LCP 有双峰**(1.4 s vs 7.2 s),是空状态 DOM 被替换导致的测量假象,不是真回归。用 Playwright 直接测 LCP 稳定在 0.5 s 左右。
4. **axe 的 `label-content-name-mismatch` 用的是「连续 token 子序列」判定**,不是字符串包含。给元素加 `aria-label` 时,可见文字必须按顺序出现在 label 里,否则报错。修法是删掉 aria-label 改用 `.sr-only`,或让 label 包含可见文字。
5. **`aria-label` 加在纯 `<span>` 上读屏不认**(axe `aria-prohibited-attr`),要么给 role,要么用 `.sr-only`。
6. **选择器先限定容器再选文本。** 全局 `get_by_role(name=…)` 会串到同名元素,曾伪装成产品 bug。

---

## 6. 纪律

- **`v2-dev` 和 `main` 只由主控推。** 执行窗口只推自己的分支,不合并、不推主干。
- 主干只能从 `/home/h-youmimier/code/sendit` 推(`pre-push` 钩子拦其它 worktree),**别删钩子**。
- 合并前先看 `origin/v2-dev` 最新提交,别重复合。
- 我这条线的产出物只有 `docs/handoff/*.md`,不碰 `src/`、`package.json`、`package-lock.json`。
- 复验报告按「确认是问题」和「可能是误报」分开写,别把测量噪声当 bug 报上去。

---

## 7. 工作树(别乱删)

`sendit-dq`(chore/data-quality)、`sendit-gym`(fix/gym-normalize)、`sendit-v4-split`(feat/redesign-v5)、`sendit-w2`(chore/w2-selfcheck-sync)。我自己的临时 worktree 用完即删。
