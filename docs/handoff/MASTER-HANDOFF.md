# 主控交接(2026-12-07)

> 给接手的新主控窗口。我(旧主控)的角色:**规划 / 写任务书 / 派给其他窗口 / 独立验收 / 合并**。用户明确要求"你不用全部事情都自己干",所以默认派活,自己只验收。

## 0. 先做这四件事
1. `cd /home/h-youmimier/code/sendit && git fetch && git status -sb`(应在 `v2-dev`,干净)。
2. 读本文件 + `docs/QUALITY.md` + `docs/briefs/R3-fixes.md`。
3. `ListAgents` 看哪些窗口在、谁 idle。
4. 查 **R3-D**(见 §2)有没有推出 `fix/badge-overlay`,有就验收。

## 1. 当前线上状态
- **2026-12-10 发布 V6 对比度**:`origin/main` = `aa4ed0c`(V6 对比度达标,5 页 axe 0),线上 bundle `assets/index-CS_pFqxi.js`。线上实测:`--text-3 #66666e`、`--banana-text #7a5f00` 已生效;`/stats` `/badges` `/log` `/me` 正常、0 横向溢出。`visual-verify.py --profile v6`:contrast 0 / touch 0 / overflow 0 / console 0;**剩余 3 条 FAIL 是 V6 有意改的判据,待产品拍板**(tokens 缺 3 个、badges Sticker=14、home「SEND IT.」0 次)。
- **2026-12-10 发布 V6 香蕉攀岩 × Apple Craft + V5.1 数据可信**：主控 `568394c8`（继承 `8f09cf68`）合入 `feat/v6-banana-apple`、V5.1 数据可信（默认合并导入/备份 v3/墓碑/持久存储）、`fix/feel-stale`、`fix/w3-polish`、`fix/w3-lib`（难度脏数据兜底 + 长历史图表稀释 + 不变量测试）与 `docs/banana-climbing`（36 家官方公开门店快照）。独立复验：22 文件 **486 用例全绿**，主包 **452.36 kB**（gzip 144.63，0 warning），375×812 全站 **14 条路由 0 溢出 / 0 `<44px` / 0 控制台报错**，记录流/撤销/收工三出口/合并导入防丢/岩馆归一/子路径构建全 PASS。
- **2026-12-08 03:2x 发布**:`origin/main` = `a12be56`(R4 岩馆名归一),线上 bundle `assets/index-Dcjp7aU7.js`,主包 471.93 kB。线上实测:`/log` chips 按归一去重、`/insights` 分组正常、0 横向溢出;`visual-verify.py` 全 PASS。
- **2026-12-08 03:0x 发布**:`origin/main` = `ec24999`(包体拆层:`/badges` `/insights` 懒加载),线上 bundle `assets/index-Dd6XYFmc.js`,主包 **470.93 kB**(gzip 152.85),无 chunk warning。线上实测:`/badges` `/insights` 直达正常、`/me` 跳转正常、`/data` 中文兜底、0 横向溢出;`visual-verify.py` 全 PASS。子路径 404 是 Pages 的 `404.html` 回退设计,不是 bug。
- **2026-12-08 02:45 发布**:`origin/main` = `6483873`(首页 44px 触摸目标 + 徽章英文名 `FLASH ×3` + V4 判据重定),线上 bundle `assets/index-PIMQObyw.js`。线上实测:首页无 <44px 交互元素、徽章无 ellipsis、`/data` 中文兜底、V4 正常。**`visual-verify.py` 在 `v2-dev` 上全 PASS**(荧光 10 条 + 字号 + 徽章档位色 + 触摸)。
  - **部署小插曲**:首次 run `47973045379` 在 `deploy-pages` 报 `No artifacts named "github-pages"`(upload 步骤成功但 artifact 服务没找到,疑似 GitHub 侧瞬时问题),`gh run rerun` 后 success。以后遇到同样报错先重跑,别急着改 workflow。
- **2026-12-08 02:0x 发布 V4 + R3-E**:`origin/main` = `bcd32e2`(V4 设计重构 + R3-E 中文兜底页),Pages run `47970240913` success;线上 bundle `assets/index-B9MKLT3V.js`(488,661 B),已核对含 `CLIMBING JOURNAL`(V4)、`墙上没这条线`(R3-E)、`备份文件已导出`(R3-C)。线上实测:首页 V4、`/me` 懒加载正常、`/data` 中文兜底、`/history` 正常、横向溢出 0。
  - **发布事故(已修)**:推 main 后 Pages run 被一个 `workflow_dispatch`(ref `v2-dev`)取消,原因是 `concurrency.cancel-in-progress: true`;重跑才成功。修复:`pages.yml` 改 `cancel-in-progress: false` + deploy job `if: github.ref == 'refs/heads/main'`,已随 `main` `e6440eb` 发布(run `47970991454` success);实测在 `v2-dev` 上 dispatch → run `47971107851` **skipped**,不再取消 main 发布。
  - **随 V4 一起上线的已知问题(均已修)**:①首页两个 15px 行内链接 → 已修 44px(`fix/v4-touch`,`6483873` 上线);②徽章英文名 ellipsis → 已改 `FLASH ×3`;③旧荧光判据 → 已按 V4 重定,`visual-verify.py` 全 PASS。**iPhone 真机 16 项仍未做**(不再阻塞发布)。
- **2026-12-07 11:56 发布**:`origin/main` = `8c0a8fb`(R3-C 手动备份 + 自检脚本盲区修复 + 纪律文档),Pages run `47815346396` success。线上 bundle `assets/index-DGhBef_3.js`(495,588 B)已含「备份文件已导出」「备份里没有换线日历」「NEW BADGES」。`v2-dev` = `2312d61`,内容已在 main 内。**Cloudflare `workers.dev` 是否同步未确认**(仓库内只有 pages.yml,那条链路在仓库外)。
  - **workers.dev 是手动发**:`wrangler.jsonc` + 本地 `wrangler deploy`,没有 CI 触发。**国内网络下 DNS 被投毒**(`face:b00c` 段),DoH 也被封,主控与复验窗口都访问不到,所以**"它现在是哪一版"至今没有结论**,不要据此判断发布成败。
  - 线上自检(6b,`github.io`):11 项冒烟全过、`≥44px` 全过、横向溢出 0、控制台 0 error/warning、SW scope `/sendit/` 正确;R3-C 线上实证:真下载到 `sendit-2026-12-07.json`(含 routeSets/routes/sessions),「备份到哪了?」整段在。
  - **`w2-selfcheck.py` 不能直接跑线上**:它用 `pg.goto(BASE + '/log')`,线上 BASE 带尾斜杠会拼成 `/sendit//log` 落到 404 页。要用得把导航改成 App 内点击,别拿它跑线上然后误判成产品坏了。
  - **两个已知小瑕疵(未修,记档)**:①直接输入子路径(如 `/sendit/history`)返回 404 但内容正常渲染(DEPLOY.md §29 的 `404.html` 回退,副作用是控制台一条 404);②未知路径(`/sendit/data`)渲染 react-router 默认**英文** "Unexpected Application Error",要中文友好页得自己加 `errorElement`(P2)。
- **2026-12-07 03:19 更新(新主控 sendit-21)**:`origin/main` = `59d9fb3`,含 R3-D 与 `fix/v2-code-split`(html-to-image 动态 import,主包 489 kB、无 chunk 警告)。Pages 部署 run `47741590796` **success**,线上 `assets/index-BeYUPrKa.js` 已含 `NEW BADGES` 文案,即 R3-D 已上线(用 `curl` 核对 bundle 字符串;hash 与本地不同是因为 `BASE_PATH` 注入)。**Cloudflare workers.dev 入口仓库里没有自动化 workflow,是否同步需人工确认**(主控网络打不开该域名)。
- 以下为旧记录:`origin/main` 原为 `a33dec2`。
- 线上两个入口:`https://youmimier.github.io/sendit/`(国内可直接访问,主入口)和 `https://sendit.youmimi060917.workers.dev`(Cloudflare,国内需代理)。
- `main` 已包含:R2 导入安全、R3-A 视觉修复两轮、R3-B 记录流、复验脚本、R1 三份审查中的两份报告。
- **`main` 不含 R3-D**(徽章层修复,尚未做完)。
- 分支关系:其他窗口在我之前往 `main` 做了一个 release 合并(`77cac31`),所以 `main` 的历史比 `v2-dev`(`60fcb96`)多了这个合并提交;我随后把 `v2-dev` 合进 `main`(`a33dec2`,只多了 `review-badge-overlay.md` 一个文档)。**内容上 `main` ⊇ `v2-dev`。** 接手后第一件事:`git checkout v2-dev && git merge origin/main`,把 `v2-dev` 追平 `main` 再继续。
- **线上数据按域名隔离**(localStorage/IndexedDB):github.io 与 workers.dev 是两个独立本地库,互不相通;视频文件不在备份里。

## 2. 进行中
| 任务 | 窗口 | 分支 | 状态 |
|---|---|---|---|
| R3-D 徽章解锁层不吞撤销 | `sendit-de` | `fix/badge-overlay` @ `0843fe9` | **已验收并合并**(`034d676`),验收记录 `docs/handoff/verify-r3d.md`。 |
| R3-C 手动备份 UX | `sendit-de` | `fix/backup-ux` @ `da1e25b` | **已验收并合并**(`356b3b6`),验收记录 `docs/handoff/verify-r3c.md`。 |
| R3-E 未知路径中文兜底 | `sendit-de` | `fix/not-found` @ `c1ca1e6` | **已验收并合并**(`534632f`),验收记录 `docs/handoff/verify-r3e.md`。主控从干净 worktree 独立复验:tsc 0 / 357 用例 / 497.87 kB;404 页与真实路由、子路径构建、运行时错误兜底全部实测通过。 |
| V4 设计重构 Phase 1 | `sendit-6e` | `feat/v4-redesign` @ `d739333` | **已验收并合并**(`ddfe38c`),验收记录 `docs/handoff/verify-v4.md`。主包 488.62 kB 无 warning;`/me` `/settings` 懒加载;六页 + 记录页实测 0 溢出 / 0 控制台报错;R3-C 导出弹层、404 兜底、子路径构建均正常。已知:徽章英文名 ellipsis、旧荧光判据待重定。 |
| 荧光判据重定(V4 色板) | `sendit-6b` | `chore/visual-verify-v4` @ `e7ae5fd` | **已验收并合并**(`552bcaf`)。10 条荧光绿全过(内容区口径);首页字号 60px ≥56 通过;徽章档位色按图标量到 2 种通过。**只剩「home 2 个 <44px」等 6e 修完再跑一次应全 PASS**。 |
| 首页 44px 触摸目标 | `sendit-6e` | `fix/v4-touch` @ `327d8c3` | **已验收并合并**(`ae74abf`),已随 `main` `6483873` 上线。首页两个行内链接 160×44 / 60×44,徽章 `FLASH ×3` 无 ellipsis;`visual-verify.py` 全 PASS。 |
| 包体拆层 | `sendit-6e` | `perf/v4-split` @ `027f4db` | **已验收并合并**(`acd4225`),已随 `main` `ec24999` 上线。主包 488.62 → **470.93 kB**,`/badges` 6.03 kB、`/insights` 12.19 kB 独立 chunk;直达/`/me` 跳转/子路径均正常,`visual-verify.py` 全 PASS。 |
| 数据质量诊断 | `sendit-6b` | `chore/data-quality` @ `a7d3404` | **已验收并合并**(`b316029`,只加 `docs/handoff/data-quality.md`)。方案已出,用户已拍板(见 §3)。 |
| feel 过期修复 | 主控子代理(`d1360a95`) | `fix/feel-stale` @ `52d238c` | **已独立复验并合入 `v2-dev`**。19 文件 392 用例全绿(+13 含变异测试红→绿),主包 472.58 kB 无 warning;Playwright 375×812 实测改难度清空+提示、同次重选保存、未改难度保留全通过,0 溢出 / 0 报错。 |
| V5-0 基础层(方案 B) | 主控子代理(`7ec84bae`) | `feat/v5-foundation` @ `5ad9a8c` | **已独立复验并合入 `v2-dev`**。19 文件 392 用例全绿;主包 475.94 kB(+4.01 kB,0 warning);`token-lint` 0 违规且变异测试红→绿;`useImmersive` 往返与 9 路由 0 溢出;`visual-verify.py` 14/14 全 PASS。可并行开 Phase 1(`V5-A/B/C/D/V`)。 |
| V5 Phase 1 + V5.1 数据可信 | 待派 | `feat/v5-home-me` / `log-history` / `data` / `moments` / `chore/v5-verify` / V5.1 | `V5-0` 已落地,待派 Phase 1 并行推进;V5.1 需主控先冻结 `updatedAt`/`deletedAt`/备份 v3 契约(仅动 `src/lib` + `src/store`,可与 Phase 1 并行)。 |
| R4 岩馆名归一 | `sendit-6b`(实施)/ `sendit-21`(独立验收) | `fix/gym-normalize` @ `6424fca` | **已验收并合并**(`badd0e7`),已随 `main` `a12be56` 上线。主控独立复验:6 条验收点全过(岩时 3+岩时攀岩馆 2 → 一行 5 条;A/B 店不合并;「攀岩馆」不变空串;chips 去重;全角/大小写合并;未命名不参与),18 文件 379 用例,`visual-verify.py` 全 PASS。 |
| V6 视觉判据重定 | `sendit-6b` | `chore/v6-verify` @ `487a683` | **已验收并合并**(`942a9a1`)。V6 主色换成香蕉金 `#FFD200`,旧绿色判据全页 0.00% 假通过;新增 `--profile v6` 按实测重定(内容区 10 页),修了虚线框块检测假阳性;触摸 0 个 <44px、0 溢出、0 控制台报错。 |
| V6 对比度修复 | `sendit-6e` | `fix/v6-contrast` @ `477959f` | **已验收并合并**(`66ca93c`),已随 `main` `aa4ed0c` 上线。axe 28 → **0**(stats/badges/session/log_start/log_active);`--text-3 #66666e`、新增 `--banana-text #7a5f00`、`--data #0062cc`;509 用例、482.89 kB 无 warning;线上 token 已生效。 |

**V4 验收门禁(2026-12-08 主控定)**:报门禁前先合最新 `origin/v2-dev` 再构建;主包 **< 500 kB 且无 chunk warning**;不许调 `chunkSizeWarningLimit` 糊过去。别只看执行窗口自述的「无 warning」。

R3-D 自述改动(未经我独立验证):autoHideMs 用默认 2800(并修了计时器被 Log 每秒重渲染重置、永远不触发的隐患);多徽章合并一层「解锁 3 个徽章」;撤销条 portal 到 body、z-index 970(徽章 960),徽章层打开时撤销条移到屏幕顶部;关闭按钮 aria 改「收下」。已知限制:徽章层仍是全屏模态,撤销条会盖住顶部计时器。交接文档 `docs/handoff/v3-badge-overlay.md`。

R3-D 要求(我已发给它):`autoHideMs` 改有限值 2800;一次解锁多个徽章合并成一层;撤销必须点得到(徽章层不盖撤销条,或顺延撤销窗口,二选一并写文档);关闭按钮文案统一为「收下」。允许改 `src/features/badges/*`、`src/pages/Log/*`、测试、`docs/handoff/v3-badge-overlay.md`。
**验收要点**:记一条会解锁多徽章的线 → 只出现一层;徽章层在时点撤销生效;≤3 秒自动关;375×812 关闭按钮 ≥44px;控制台 0 报错;tsc/build/test 全绿。依据 `docs/handoff/review-badge-overlay.md`(z-index 960 盖住撤销条 850,Log 页传 `autoHideMs={0}`)。

## 3. 用户已拍板的决定(不要重新问)
- **V4 全面重构(2026-12-08 01:35 用户在主控窗口确认)**:全面按《视觉规范与五页重构》执行,**取代 R3-A 的 C 折中**;批准更换核心色板 `--c-black #111111` / `--c-paper #F1EFDF` / `--c-neon #B5F51A`(tokens.css 的冻结条款对本次不适用)。分支 `feat/v4-redesign`(sendit-6e)**已验收合并**(`ddfe38c`,主包 488.62 kB 无 warning)。旧荧光绿面积判据(按 `#C6FF00` 统计)作废,**合并后要按新色板重定 `visual-verify.py` 基准或改人工目测**(未做)。
- **视觉走 C 折中**(已被 V4 取代,保留作历史):卡片黑描边 + 硬阴影恢复,荧光绿面积低于改版前;之后用户又选"徽章卡和首页大标题都恢复"(已做,第二轮)。徽章页荧光绿 21.55% 贴着判据上限 22%,若用户在手机上嫌满再收。
- **删掉长按「记上去」复制上一条**(已删,R3-B)。⚠ `sendit-52` 曾转述用户说"保留长按复制",与用户在我窗口的明确回答冲突,我坚持了用户在主控窗口的直接回答;`fix/log-copy` 分支已作废,**不要合**。如用户日后在主控窗口改口再说。
- **云账号 / 多设备同步先不做**,先补手动备份。
- **没有用户明确同意不要推 `origin/main`**(这次已获同意并已推)。
- **数据质量(2026-12-10 01:2x 用户拍板)**:①改难度后 `feel` 过期选 **A:改 grade 时清空 feel + 提示重标**(不动 types/备份格式);②评分校准需要真实备份,**用户现在从手机导出 3–5 份**;③`gradeBase` **等有数据再改**,不现在改成等比数列。方案见 `docs/handoff/data-quality.md`。
- **V5 设计收敛重构(2026-12-10 01:26 用户拍板方案 B)**:走暗色精修 + 信息架构收敛(`docs/briefs/V5-redesign.md`),保留 V4 暗色色板 `#111111 / #F1EFDF / #B5F51A` 与黄油体 400;浅色版 `46d3c41` 仅归档至 `origin/archive/v5-light` 不合并。
- **产品路线图 V5(2026-12-10 用户拍板,见 `docs/PRODUCT-V5.md` §7)**:① **2026 年报**要做,目标 12-28 前上线(作为 `V5-D` 续派);② **香蕉攀岩**大概率 V 级(待照片确认),岩馆难度体系暂不做,VB 缺口进 V6;③ **项目线**选手动标星(线路行加「☆ 在磨」,记录流与结束小结不加提问);④ **只读分享链接(无后端)**进 V7 第一步;⑤ **`workers.dev` 同步**走 Cloudflare 控制台接 Git 集成(不再依赖本机手动 `wrangler deploy`)。
- **上线策略(2026-12-08 02:15 用户在主控窗口拍板):看着没问题就发**,不再等 iPhone 真机 16 项。真机清单 `docs/IPHONE-TEST.md` 仍建议测(尤其视频拍摄/分享/持久化、PWA 安全区),但**不再阻塞发布**;发现问题按线上 bug 修。此前「先等真机」的决定作废。
- **长按复制最终结论:保持删掉**(用户在新主控窗口确认)。

> **长按复制(已于 2026-12-07 由新主控窗口向用户确认,冲突关闭):** 用户最终选择**保持删掉**。线上与 `v2-dev` 均按 R3-B「删长按复制」发布,`fix/log-copy` 不再考虑;恢复方案(补 routeId + 防重锁)如需再议另开。

## 4. 待办(按优先级,均需派给其他窗口)

**已完成、别再派**:R3-C 手动备份、R3-D 徽章层、R3-E 404 兜底、V4 Phase 1(含「我的」页)、首页 44px、徽章英文名、荧光判据重定。

1. **iPhone 真机 16 项**(`docs/IPHONE-TEST.md`):不再阻塞发布,但视频拍摄/分享/持久化、PWA 安全区、存储配额只有真机能验。用户有空就测,发现问题按线上 bug 修。
2. **读 `review/data-sync` 报告**(`git show origin/review/data-sync:docs/handoff/review-data-sync.md`,204 行):云同步启动前必读;没验证过,按 R1-B 的方式对着代码核。
3. **数据质量**:岩馆名归一已完成(R4);评分(`score.ts`)未校准、`gymFeelStats` 需 ≥10 条有体感标记、改难度后 `feel` 可能过期——诊断待派(原计划 6b,等 R4 合完再开)。
4. **V4 收尾**:设置页橙色印章与撕纸边未收敛(不在五页范围);`/insights` 的「AI 成长分析」没做(现在只基于记录,不能假装看动作);搭子/社区/岩馆/云同步仍是 `/me` 占位。
5. **包体余量**:主包 470.93 kB,离 500 kB 警告线约 29 kB(`/badges` `/insights` 已拆)。再往首屏加东西前先看余量。
6. **字体子集化、`Sheet` 其它对比度、T6 UI 整合**(已推迟)。
7. **云同步(D 块)**:前提是数据加 `updatedAt`、墓碑、设备 ID、备份 version 3、合并 API、视频按需拉取、账号合规;后端候选 Cloudflare Workers+D1+R2 / BaaS。**先出方案和费用估算,不直接开发,需用户批准成本。**
8. **仓库清理**:`docs/v2-audit-r7`(第七次全量复验报告)可合;`fix/log-copy` 已作废可删;`review/visual`、`review/data-sync` 是只读报告;worktree `sendit-doc7`、`sendit-v4-touch`、`sendit-vv4`、`/tmp/w2-mut` 可清。

## 5. 窗口名册(名字即地址,`SendMessage({to: name})`)

> **主控 = 会话 `568394c8-09b5-4c14-9934-fd9ad5d435bf`（2026-12-10 14:23 用户指定继承 `8f09cf68-c6a0-4eac-a06c-7c8604634b63` 全部职责与使命，以本节为准）。** 主控归属变更时,当场改这一行;下一个接手的人只看这里,不用靠跨会话消息互相确认。`sendit-de` / `sendit-21` 为执行与复验窗口（只推自己分支,合并/发布/派活归主控）。
>
> **主干保护**:`.git/hooks/pre-push` 只允许从 `/home/h-youmimier/code/sendit` 推 `main` / `v2-dev`(或临时 `SENDIT_ALLOW_MAIN_PUSH=1`)。**别删钩子**,它是唯一挡住两个会话同时推主干的东西;要改放行名单先告诉主控,改完同步 `docs/tools/git-hooks/pre-push` 副本。

- `sendit-de`:R2 导入安全、R3-B 记录流、R3-D、R3-C、R3-E、V4 验收、R4 验收。靠谱,文档规范。**已交回主控,执行窗口。**
  - ⚠ **2026-12-07 用户曾在 `sendit-de` 窗口说「你是新主控啊」**,它因此按主控做过合并与发布;同一时期用户又在 `sendit-21` 窗口直接下指令(上线、修报错页)。**两个窗口一度都认为自己是主控。** **2026-12-07 00:58 用户拍板:主控 = `sendit-21`**;但 **2026-12-08 01:13 用户又在 `sendit-de` 窗口说「你还是主控,去验收」**,主控回到 `sendit-de`。两个窗口别再同时合并——合并前先看 `origin/v2-dev` 最新提交,别把对方刚合的再合一遍。
- `sendit-6e`:R3-A 视觉两轮。**有一次没处理我的消息(第二轮),要确认它回了"收到,开始"。**
- `sendit-6b`:复验员,脚本 `docs/tools/visual-verify.py`(用法 `docs/tools/visual-verify.md`)。**它不改 src/**,只验收。可用于复验 R3-D 之外的视觉改动。
- `sendit-52`:审查员(R1-B、徽章层报告)。**它早期没收到我的一条派工**,所以派工后一定要等"收到,开始"。别信它转述的"用户说…"。
- 其余 idle 窗口(sendit-8c、sendit-56、youmimi-* 等)不确定职责,没用过。

## 6. 工作纪律(必须遵守,都是踩过坑的)
- **派工前**:`git fetch`、`git ls-remote --heads origin` 查有没有同名分支;**还要查本地 worktree**(`git worktree list`),别让两个窗口各做一遍同一个任务。
- **`docs/handoff/` 里提到的远端分支可能已经合并后删除**(`feat/v3-w2`、`fix/v2-code-split`、`feat/v2-contrast` 等 14 处)。文档没写"已合并删除",照着 `git checkout` 会失败——先 `git ls-remote --heads origin` 确认,找不到就说明已合入主干,从 `v2-dev` 开新分支即可。**这不是文档过期,别挨个改。**
- **只删自己建的 worktree。** 2026-12-07 03:05–03:30 之间,worktree 清单里 `badge-overlay`、`r3a`、`review-badge`、`split` 四个目录凭空消失,`sendit-w4` 被删后重建,查不出是谁。删别人的目录会把里面**没推的改动**一起删掉,且事后无法追溯。要清理别人的先发消息问;删自己的之前先 `push` 分支。
- 任务书写进仓库(`docs/briefs/`),消息里只给路径和要点;**要求先回"收到,开始"**;窗口只推自己的分支、**不合并、不推 main/v2-dev**、用自己的独立 worktree(不占 `/home/h-youmimier/code/sendit`)。
- **验收不信自述**:自己跑 `tsc --noEmit`、`vitest run`、`vite build`,并在 375×812 真实浏览器里复现关键行为;视觉用 `visual-verify.py`;实施者不给自己验收。
- 验收用 `/tmp` worktree + `vite preview --port <空闲端口> --host 127.0.0.1 --bypass-lock`;清理进程用 `fuser -k <端口>/tcp`,**不要用 `pkill -f`**(会匹配到自己的 shell 把命令带死)。
- **自动化脚本的选择器要先限定容器再按文本找**。`sendit-8c` 踩过:`get_by_role('button', name=/FLASH/)` 会先命中历史里的 FLASH 线路行(行的无障碍名字里也含「FLASH」),点下去打开的是「编辑这条线」,表现为"点了没反应"。正解:`[role=group][aria-label="结果"] button` 再 filter 文本。同理,`ClimbRow` 的行现在是 `div[role=button]`、**没有 aria-label**(`e38662c` 为了把 `label-content-name-mismatch` 归零特意去掉的),别为测试把它加回去。
- 合并流程:`git fetch` → `git merge origin/<分支>` → tsc/test → `git push origin HEAD:v2-dev`;非快进被拒就先 merge 远端再推。
- 另一个窗口说"用户说…"时,以用户在**主控窗口**的直接回答为准;冲突时提问让用户裁决,不替用户选。
- **主干有 git 钩子拦着**:`.git/hooks/pre-push` 会拒绝从非主控 worktree 推到 `main` / `v2-dev`(主控 checkout = `/home/h-youmimier/code/sendit`)。放行办法只有两个:从主控 checkout 推,或 `SENDIT_ALLOW_MAIN_PUSH=1`。**钩子不进 git、不跟仓库走**,副本在 `docs/tools/git-hooks/pre-push`,换机器/重新 clone 后要 `cp` 到 `.git/hooks/` 再 `chmod +x`。注意:被远端判定为 non-fast-forward 的推送,git 不会给钩子 stdin,所以钩子看不到、也不会拦——那种推送本来就推不上去。
- **2026-12-07 用户拍板:主干操作统一走主控。** 用户此前习惯在不同窗口直接下指令,`sendit-6e` 因此按用户要求推过 `main`(`270a313`)、`sendit-6b` 也被要求合过一次(执行时已 up to date)。**不要再把这类推送当成越权**——先问是不是用户让做的。现在已通知各窗口:只推自己分支,要合并/上线发消息给主控;主控收到后自己合、自己发。
- 异常状态要给出口:算出数据异常却只提示、不给修正入口 = 没做完。
- `docs/tools/shot.py` 的整页截图会把固定底栏拍在页面中间,不是布局 bug。
- Node 22:`export PATH=$HOME/.local/node/bin:$PATH`。
- 偶发:合并 `fix/log-flow` 后我跑 `vitest` 出现过一次 `1 failed | 14 passed`,重跑 7 次全绿,**没定位原因**;若再出现,查是哪个文件。
  - **2026-12-07 新主控追查**:当前套件(16 文件 345 用例)连跑 20 次全绿,再 `--sequence.shuffle` 跑 10 次也全绿,**没复现**。`1 failed | 14 passed` 说明当时只有 15 个测试文件,今天的 16 个里多出来的那个不在嫌疑范围内。真再碰到:别急着重跑,先 `npx vitest run --reporter=verbose 2>&1 | tee /tmp/flake.log` 抓现场,`grep -E "FAIL|✕"` 看是哪个文件、哪条用例。

## 7. 关键文件索引
- 质量规范 `docs/QUALITY.md`(§2 风格、§4 对比度);设计 token `src/styles/tokens.css`(`--c-mute-on-dark/light`)。
- 部署 `docs/DEPLOY.md`;GitHub Pages `.github/workflows/pages.yml`;子路径靠 `BASE_PATH`。
- 任务书 `docs/briefs/`(`V2-next.md`、`R1-review.md`、`R3-fixes.md`、`V3-ui-refresh.md`);交接/报告 `docs/handoff/`(`v2-audit.md`、`review-*.md`、`v2-import-safety.md`、`v3-*.md`)。
- 备份:`src/lib/backup.ts`(`previewImport`、版本闸门 `BACKUP_MAX_VERSION`),导出 `version: 2`;孤儿视频清理守卫 `videosLoad !== 'ok'` + 5 分钟宽限,**不要动**。
- 完整旧对话:`/home/h-youmimier/.u1s1/agents/claude/config/projects/-home-h-youmimier-code-sendit/543e2f4c-dc88-4cff-a60b-755e595212e5.jsonl`。
- 记忆目录里有 `sendit-decisions-2026-12.md` 等条目,新窗口会自动加载。
