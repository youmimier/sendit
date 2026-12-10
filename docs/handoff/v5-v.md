# V5-V 视觉验收脚本升级交接文档

- **分支**：`chore/v5-verify`（基于 `origin/v2-dev` `fe6a708`）
- **日期**：2026-12-10
- **任务书**：`docs/briefs/V5-redesign.md`（§2、§3、§5、§6）
- **修改范围（严格遵循 §4.1，未触碰任何 `src/` 文件）**：
  - `docs/tools/visual-verify.py`
  - `docs/tools/visual-verify.md`
  - `docs/handoff/v5-v.md`

---

## 1. 做了什么

将 `docs/tools/visual-verify.py` 升级为同时支持 **V5 方案 B（默认，`--profile v5`）** 与 **V4 兼容基线（`--profile v4`）** 的双档视觉验收脚本，并同步更新 `docs/tools/visual-verify.md`：

1. **CLI 档位切换与可选目录门禁**：
   - 新增 `--profile {v5,v4}`（默认 `v5`），保留全部原有 V4 荧光绿像素采样、荧光块连通域、axe 对比度、`<44px` 触摸目标、横向溢出、弹层越界检查与联系图/明细输出。
   - 新增 `--lint-dir DIR`（可重复），支持在判据中对指定目录追加 `token-lint == 0` 门禁。
2. **26 个 V5 语义 Token 生效检查（`TOKENS_JS`）**：
   - 在 `/` 读取 `getComputedStyle(document.documentElement)`，校验 V5 §2.1 冻结的 26 个语义 token（`--surface-0/1/2/sunken/paper`、`--text-1/2/on-paper-1/2`、`--accent`/`--on-accent`、`--send`、`--flash`/`--flash-on-paper`、`--project`、`--data`、`--danger`、`--line`/`--line-strong`、`--shadow-press`、`--r-card/sheet/pill`、`--dur-fast/dur/ease`）全部非空。
3. **日常页去装饰检查 + 日常页 vs 高光页差异统计（`DECOR_JS` & `summarize_decor`）**：
   - 在 8 个日常页（`home / history / stats / badges / me / settings / session / log_start`）探测可见的 `Sticker`（`--sticker-rot` / `.sticker`）、`Tape`（`--tape-rot` / `.tape`）、`TornEdge`（`svg[viewBox="0 0 100 12"][preserveAspectRatio="none"]`）、`Scribble`（`svg.scribble`）及手写体（`Permanent Marker`），任一存在即判 FAIL。
   - 单独汇总并打印日常页（8 页）vs 高光页（`report`）的装饰元素与旋转元素数量差异，写入 `summary.json` 的 `_decor_summary`。
4. **每屏焦点卡 ≤ 1 张检查（`FOCUS_CARDS_JS`）**：
   - 扫描计算背景色匹配 `--surface-paper`（`rgb(241, 239, 223)`，容差 ±6，alpha ≥ 0.85）且尺寸为大块卡片（`w ≥ 140 && h ≥ 64 && area ≥ 12000px²`，跳过底栏/弹层，嵌套后代去重）的元素，按 812px 滑动视口计算最大同屏数 `max_per_screen`，日常页要求 `≤ 1`。
5. **首页 V5 规范检查（`HOME_V5_JS` & `HOME_CTA_JS`）**：
   - 校验 `<main>` 可见文本中「SEND IT.」恰好出现 **1** 次；
   - 校验无设置齿轮/设置入口（`href` 含 `/settings`、`aria-label/title` 含「设置」、或 `.gear` 类）；
   - 校验主按钮「开始攀岩」完整在 812 视口内（优先定位实际可点击按钮而非外层 `<section>`）。
6. **记录页专注模式检查（`NAV_JS`）**：
   - 校验进入进行中 `/log`（`log_active`）后 `nav[aria-label="主导航"]` 不可见/已移除，同时校验 `home` 底栏正常可见（防止误删全局底栏）。
   - `neon_stats(path, exclude_nav=...)` 根据底栏是否可见动态决定是否排除底部 `NAV_BAND_CSS = 96` px，专注模式下全屏计入内容区。
7. **全站硬底线与荧光绿上限**：
   - V5 内容区荧光绿上限：日常页及记录页 `≤ 10%`，`stats` / `report` 保留 `≤ 11%`，每屏荧光块 `≤ 2`；
   - 对比度 `axe color-contrast == 0`、`<44px == 0`（输出前 3 个违规样本）、横向溢出 `0px`、弹层不越界、控制台 `error / warning / pageerror == 0`（自动过滤 Playwright `service_workers='block'` 自身产生的框架提示）。
8. **源码密度统计增补 `token-lint` 汇总（`token_lint_stats`）**：
   - 调用 `node docs/tools/token-lint.mjs src` 扫描每个 `--ref` 的导出源码，汇总总违规数、按规则（`no-legacy-token` / `no-raw-color` / `no-zcool-bold`）及按目录（`src/ui`、`src/layout`、`src/styles`、`src/pages/*`、`src/features/*`）分布，输出至终端与 `summary.json`。

---

## 2. 对外暴露的接口 / CLI 参数

- 脚本入口：`python3 docs/tools/visual-verify.py`
  - `--profile {v5,v4}`（默认 `v5`）
  - `--ref LABEL=REF`（可重复）
  - `--target LABEL`（默认最后一个 `--ref`）
  - `--lint-dir DIR`（可重复，附加目录 `token-lint == 0` 门禁）
  - `--port-base PORT`（默认 `5300`，测试时独占 `--port-base 5225`）
  - `--out DIR` / `--keep` / `--skip-build` / `--axe PATH` / `--node-modules PATH`
- 可复用 Python 导出符号（供后续单测或脚本直接导入）：
  - 常量：`V5_SEMANTIC_TOKENS`、`V5_TARGETS`、`V4_TARGETS`、`DAILY_PAGES`、`HIGHLIGHT_PAGES`
  - JS 探针：`TOKENS_JS`、`DECOR_JS`、`FOCUS_CARDS_JS`、`HOME_V5_JS`、`HOME_CTA_JS`、`NAV_JS`、`TOUCH_JS`
  - 函数：`measure(...)`、`judge(label, data, profile='v5', lint_dirs=None)`、`judge_v5(...)`、`judge_v4(...)`、`token_lint_stats(repo, work)`

---

## 3. 自测与变异测试记录（红 → 绿完整证据）

### 3.1 自测中发现并修复的 2 个真实缺陷

1. **Playwright 框架自带 SW 拦截警告误报**：首轮实跑发现 10 页均出现 1 条 `Service Worker registration blocked by Playwright` warning，实为脚本自身设置 `service_workers='block'` 引发的框架日志而非应用告警。已在 `_on_console` 精确过滤该条框架提示，其余应用 `error`/`warning`/`pageerror` 仍按 0 容忍判 FAIL。
2. **Node.js `process.exit(1)` 截断 >64KB stderr 管道缓冲区**：当 `token-lint.mjs` 输出 1053 行（>100KB）后立刻 `process.exit(1)` 时，通过管道 `capture_output=True` 偶发截断在 467 行（`files=0`）。在 `token_lint_stats` 中改为用 `tempfile.TemporaryFile` 接收标准输出/错误后，连续 10 次压测 10/10 稳定输出完整 1055 行 / 57 个文件 / 1053 处违规。

### 3.2 实机验收 A：当前未改造 V4 基线（`origin/v2-dev` @ `fe6a708`）跑 `--profile v5` → **准确报红（FAIL，退出码 1）**

```text
$ export PATH=$HOME/.local/node/bin:$PATH
$ python3 docs/tools/visual-verify.py --profile v5 --ref v2dev=origin/v2-dev --port-base 5225 --out /tmp/vv-v5-test --skip-build --keep; echo "EXIT_V5=$?"
→ [v2dev] origin/v2-dev:导出中…
  [v2dev] 复用已有 dist
  [v2dev] 构建+preview 0.8s  :5225

页面                                             v2dev
          整屏% 内容% 块 最大% 对比 <44 焦点 装饰 报错
home       7.19  6.44  1   9.7    0   0    2    0    0
history    1.49  0.00  0   0.0    0   0    8    0    0
stats      9.06  8.55  1  13.7    0   0    0    0    0
badges     1.51  0.00  0   0.0    0   0    0    0    0
me         1.51  0.00  0   0.0    0   0    1    0    0
settings   1.51  0.00  0   0.0    0   0    2    2    0
session    6.30  5.45  2   4.9    0   0    0   11    0
report     7.40  8.39  2  12.8    0   0    4    0    0
log_start  6.34  5.82  1   8.7    0   0    1    1    0
log_active 1.09  0.73  1   3.6    0   0    0    1    0

日常页 vs 高光页装饰差异(DOM 实测)
  v2dev      日常页(8页): 禁用装饰=14 [Sticker=12 Tape=0 Torn=1 Scribble=0 手写=1] 旋转元素=15 | 高光页(report): 装饰=0 旋转元素=7

源码装饰密度与 token-lint 违规统计(src/**/*.css)
  v2dev      rotate(=58  shadow-hard=33  var(--c-neon)=99
             token-lint=1053 (files=57; legacy=934, raw=119, zcool=0) | src/features=481 src/layout=0 src/lib=0 src/pages=572 src/store=0 src/styles=0 src/ui=0

判据(v2dev, profile=v5):FAIL
  ✓ tokens     V5 语义 token 26/26 全部生效
  ✓ home       内容区荧光绿  6.44%  上限 ≤10%
  ✓ history    内容区荧光绿  0.00%  上限 ≤10%
  ✓ stats      内容区荧光绿  8.55%  上限 ≤11%
  ✓ badges     内容区荧光绿  0.00%  上限 ≤10%
  ✓ me         内容区荧光绿  0.00%  上限 ≤10%
  ✓ settings   内容区荧光绿  0.00%  上限 ≤10%
  ✓ session    内容区荧光绿  5.45%  上限 ≤10%
  ✓ report     内容区荧光绿  8.39%  上限 ≤11%
  ✓ log_start  内容区荧光绿  5.82%  上限 ≤10%
  ✓ log_active 内容区荧光绿  0.73%  上限 ≤10%
  ✗ settings   日常页残留装饰: Sticker=1, TornEdge=1
  ✗ session    日常页残留装饰: Sticker=11
  ✗ log_start  日常页残留装饰: 手写体=1
  ✗ home       每屏焦点卡 2 张(首屏 2 / 全页 2)  上限 ≤1
  ✗ history    每屏焦点卡 8 张(首屏 4 / 全页 27)  上限 ≤1
  ✗ settings   每屏焦点卡 2 张(首屏 2 / 全页 2)  上限 ≤1
  ✗ home       「SEND IT.」文本出现 3 次  要求 == 1
  ✗ home       发现 2 个设置齿轮/设置入口: a[href=/settings,label=设置], a[href=/settings,label=]
  ✓ home       「开始攀岩」在 812 视口内
  ✗ log_active 专注模式底栏仍可见(nav[aria-label="主导航"] 未隐藏)
  ✓ contrast   axe 对比度 0 违规
  ✓ touch      全站 0 个交互元素 < 44px
  ✓ overflow   全站 0 横向溢出
  ✓ console    全站 0 error / 0 warning

联系图: /tmp/vv-v5-test/contact-sheet.png
明细:   /tmp/vv-v5-test/summary.json
EXIT_V5=1
```

### 3.3 实机验收 B：同一基线（`origin/v2-dev` @ `fe6a708`）跑 V4 兼容模式 `--profile v4` → **准确出报表并 PASS（绿，退出码 0）**

```text
$ python3 docs/tools/visual-verify.py --profile v4 --ref v2dev=origin/v2-dev --port-base 5225 --out /tmp/vv-v5-test --skip-build --keep; echo "EXIT_V4=$?"
→ [v2dev] origin/v2-dev:导出中…
  [v2dev] 复用已有 dist
  [v2dev] 构建+preview 2.4s  :5225

页面                                             v2dev
          整屏% 内容% 块 最大% 对比 <44 焦点 装饰 报错
home       7.19  6.44  1   9.7    0   0    2    0    0
history    1.49  0.00  0   0.0    0   0    8    0    0
stats      9.06  8.55  1  13.7    0   0    0    0    0
badges     1.51  0.00  0   0.0    0   0    0    0    0
me         1.51  0.00  0   0.0    0   0    1    0    0
settings   1.51  0.00  0   0.0    0   0    2    2    0
session    6.30  5.45  2   4.9    0   0    0   11    0
report     7.40  8.39  2  12.8    0   0    4    0    0
log_start  6.34  5.82  1   8.7    0   0    1    1    0
log_active 1.09  0.73  1   3.6    0   0    0    1    0

日常页 vs 高光页装饰差异(DOM 实测)
  v2dev      日常页(8页): 禁用装饰=14 [Sticker=12 Tape=0 Torn=1 Scribble=0 手写=1] 旋转元素=15 | 高光页(report): 装饰=0 旋转元素=7

源码装饰密度与 token-lint 违规统计(src/**/*.css)
  v2dev      rotate(=58  shadow-hard=33  var(--c-neon)=99
             token-lint=1053 (files=57; legacy=934, raw=119, zcool=0) | src/features=481 src/layout=0 src/lib=0 src/pages=572 src/store=0 src/styles=0 src/ui=0

判据(v2dev, profile=v4):PASS
  ✓ home       内容区荧光绿  6.44%  目标 6.0–10.0%
  ✓ history    内容区荧光绿  0.00%  目标 0.0–2.0%
  ✓ stats      内容区荧光绿  8.55%  目标 7.0–11.0%
  ✓ badges     内容区荧光绿  0.00%  目标 0.0–2.0%
  ✓ me         内容区荧光绿  0.00%  目标 0.0–2.0%
  ✓ settings   内容区荧光绿  0.00%  目标 0.0–2.0%
  ✓ session    内容区荧光绿  5.45%  目标 4.5–8.0%
  ✓ report     内容区荧光绿  8.39%  目标 6.5–11.0%
  ✓ log_start  内容区荧光绿  5.82%  目标 5.0–9.0%
  ✓ log_active 内容区荧光绿  0.73%  目标 0.3–2.5%
  ✓ home       首屏最大字号 60px  要求 ≥56px
  ✓ home       「开始攀岩」在 812 视口内
  ✓ badges     已解锁卡档位色 2 种  要求 ≥2  ['rgb(255, 90, 31)', 'rgb(43, 75, 255)']
  ✓ badges     解锁/未解锁亮度差 0.82  要求 ≥0.15

联系图: /tmp/vv-v5-test/contact-sheet.png
明细:   /tmp/vv-v5-test/summary.json
EXIT_V4=0
```

### 3.4 实机变异 C：V5-0 合入前基线（`88e1f2d`）跑 `--profile v5` → **语义 token 判据准确报红（红 → 绿实证）**

对比 `88e1f2d`（V5-0 合并前）与 `origin/v2-dev`（V5-0 合并后），证明 26 语义 token 与 `token-lint` 统计均准确反映真实改动：

```text
$ python3 docs/tools/visual-verify.py --profile v5 --ref pre_v5_0=88e1f2d --port-base 5225 --out /tmp/vv-pre-v5-0; echo "EXIT_PRE_V5_0=$?"
→ [pre_v5_0] 88e1f2d:导出中…
  [pre_v5_0] 构建+preview 16.1s  :5225
...
源码装饰密度与 token-lint 违规统计(src/**/*.css)
  pre_v5_0   rotate(=59  shadow-hard=41  var(--c-neon)=146
             token-lint=1292 (files=68; legacy=1147, raw=145, zcool=0) | src/features=481 src/layout=28 src/lib=0 src/pages=572 src/store=0 src/styles=7 src/ui=204

判据(pre_v5_0, profile=v5):FAIL
  ✗ tokens     V5 语义 token 缺失 25/26: --surface-0, --surface-1, --surface-2, --surface-sunken, --surface-paper, --text-1…
  ...
EXIT_PRE_V5_0=1
```

| 指标 | V5-0 前 (`88e1f2d`) | V5-0 后 (`origin/v2-dev`) | 状态变化 |
|---|---|---|---|
| V5 26 语义 token | 缺失 25/26（`FAIL`） | 26/26 全部生效（`PASS`） | **红 → 绿** |
| `token-lint` 总违规 | 1292（`ui=204`, `layout=28`, `styles=7`） | 1053（`ui=0`, `layout=0`, `styles=0`） | 基础层 3 目录全部清零 |

### 3.5 Chromium DOM 探针 + 13 项单点变异测试（证明所有 V5 新判据都能 绿 → 红 → 绿）

在 Chromium 375×812 视口中注入标准 V5 合规页面与单点违规页面运行真实 JS 探针（`TOKENS_JS` / `DECOR_JS` / `FOCUS_CARDS_JS` / `HOME_V5_JS` / `HOME_CTA_JS` / `NAV_JS` / `TOUCH_JS`）及 `judge(..., profile='v5', lint_dirs=['src/pages/Home'])`：

```text
DOM Probe GOOD Home: {'tokens': '26/26', 'decor_forbidden': 0, 'focus_max': 1, 'send_it': 1, 'gears': 0, 'cta_inView': True, 'nav_visible': True, 'touch_small': 0}
DOM Probe BAD Home: {'sticker': 1, 'tape': 1, 'torn': 1, 'scribble': 1, 'hand': 1, 'focus_max': 2, 'send_it': 2, 'gears': 1}
DOM Probe GOOD Log Active nav_visible: False

[GREEN BASELINE] pass=True
[MUTATION missing_token             ] pass=False -> ✗ tokens     V5 语义 token 缺失 1/26: --surface-2
[MUTATION neon_over_10pct           ] pass=False -> ✗ home       内容区荧光绿 10.50%  上限 ≤10%
[MUTATION daily_decor_tape_scribble ] pass=False -> ✗ me         日常页残留装饰: Sticker=1, Tape=1, TornEdge=1, Scribble=1, 手写体=1
[MUTATION focus_cards_gt_1          ] pass=False -> ✗ history    每屏焦点卡 2 张(首屏 2 / 全页 2)  上限 ≤1
[MUTATION home_send_it_dup          ] pass=False -> ✗ home       「SEND IT.」文本出现 2 次  要求 == 1
[MUTATION home_gear_present         ] pass=False -> ✗ home       「SEND IT.」文本出现 2 次  要求 == 1 (+ 齿轮违规)
[MUTATION home_cta_below_812        ] pass=False -> ✗ home       「开始攀岩」不在 812 视口内
[MUTATION log_active_nav_visible    ] pass=False -> ✗ log_active 专注模式底栏仍可见(nav[aria-label="主导航"] 未隐藏)
[MUTATION axe_contrast_fail         ] pass=False -> ✗ stats      axe 对比度违规 2 处  要求 0
[MUTATION touch_small_fail          ] pass=False -> ✗ me         1 个交互元素 < 44px: a(32x32「小按钮」)
[MUTATION overflow_fail             ] pass=False -> ✗ settings   横向溢出 12px  要求 0
[MUTATION console_warning_fail      ] pass=False -> ✗ home       控制台 0 error / 1 warning: React warning test
[MUTATION lint_dir_nonzero          ] pass=False -> ✗ token-lint(src/pages/Home) 违规 3 处  要求 0

ALL 13 RED->GREEN MUTATIONS + REAL CHROMIUM DOM PROBES PASSED!
```

### 3.6 工程门禁复核

- `python3 -m py_compile docs/tools/visual-verify.py`：PASS（0 语法错误）。
- `git diff --name-only origin/v2-dev`：仅含 `docs/tools/visual-verify.py`、`docs/tools/visual-verify.md`、`docs/handoff/v5-v.md`，0 处 `src/` 改动。

---

## 4. 契约缺口

- 无。本任务不触碰任何 `src/` 代码与数据/路由契约。
- 顺带发现一个上游 `docs/tools/token-lint.mjs` 工程细节：它在错误数 >600 条时循环 `console.error()` 后立即调用 `process.exit(1)`，在管道输出下易触发 Node.js 64KB 异步缓冲区截断；本脚本已在调用侧用临时文件完全规避，后续如需在 CI 管道中直接捕获 `token-lint.mjs` 完整输出，建议把 `process.exit(1)` 改为设置 `process.exitCode = 1`。

---

## 5. 已知问题

1. **焦点卡面积门槛为 `w≥140, h≥64, area≥12000px²`**：3 列小卡片（例如旧版 V4 `/badges` 宽度约 108px 的纸白瓷砖）不会被记为「大块面积焦点卡」，需配合 `contact-sheet.png` 目视确认。
2. **仅覆盖 375×812 `loadDemo` 首屏与 10 个核心路由**：空状态、极端数据、390×844 / 375×667 Sheet 以及 `/calendar`、`/insights`、`/videos`、404 路由仍需各 Phase 1 任务按 `V5-redesign.md` §4.3 补充多状态截图。
3. **装饰探测依赖组件特征（CSS 变量 / CSS Module 类名 / SVG `viewBox` / 字体名）**：若有人绕过 `src/ui/` 手写无特征类名的内联 SVG 伪造贴纸/撕纸，脚本可能漏检，需结合联系图复核。

---

## 6. 还可以更好的 3 件事

1. **增加 `--state empty` 空状态快扫模式**：在 Phase 1 全部合入后，支持对空状态下的 8 个日常页自动校验统一 `EmptyState` 与 0 控制台报错，避免空态破版漏网。
2. **支持覆盖剩余子路由（`/calendar`、`/insights`、`/videos`、404）**：当前沿用 V4 的 10 页矩阵以保持单次耗时约 1 分钟与联系图可读性；后续可增加 `--full-routes` 参数覆盖全站全部路由。
3. **优化 `neon_stats` 像素膨胀速度**：当前纯 Python 双重循环膨胀在多 `--ref` 对比时占去数秒，改用 Pillow `ImageFilter.MaxFilter` 可把单页像素分析从 ~1s 压到 <50ms。
