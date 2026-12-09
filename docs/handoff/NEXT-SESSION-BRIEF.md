# 交接给新窗口(2026-12-08,由 sendit-21 写)

> 用户要删掉 `sendit-21` 这个会话,把活交给一个更聪明的窗口。**这份文档就是交接单**,读完再动手。
> 权威文档仍是 `docs/handoff/MASTER-HANDOFF.md`(主控 `sendit-de` 维护),本文只补它没覆盖的现状与坑。

---

## 0. 一句话现状

**线上 `main` = `a12be56`**:V4 设计重构 + R3-E 中文兜底页 + R4 岩馆名归一 + Pages 部署保护,`github.io` 已实测确认。
**`workers.dev` 第二入口仍是旧版**,只能手动发(见 §4.1)。

## 1. 先做三件事

1. `cd /home/h-youmimier/code/sendit && git fetch && git status -sb && git worktree list`
2. 读 `docs/handoff/MASTER-HANDOFF.md`(尤其 §5 名册:主控归属写死在那里)
3. `ListAgents`,然后**给 `sendit-de` 发消息报到**——**它是主控**,合并/发布/派活归它

## 2. 角色(别搞错)

| 窗口 | 角色 |
|---|---|
| `sendit-de` | **主控**:合并、推 main、发布、派活 |
| `sendit-21`(本会话) | 执行/复验窗口,**即将被删除** |
| `sendit-6b` | 复验 + 评分/洞察方向(现做 `chore/data-quality`) |
| `sendit-6e` | 视觉/V4 |
| `sendit-8c` | 自检脚本 `w2-selfcheck.py` |
| `sendit-26`/`52`/`56`/`8f`/`aa`/`94` | 待命 |

⚠ 今天主控来回换过三次(用户在不同窗口各说过一次),**以 `MASTER-HANDOFF.md` §5 那一行为准**,别靠跨会话消息互相确认。

## 3. 在飞的事(别重复做)

| 事 | 谁 | 状态 |
|---|---|---|
| `chore/data-quality` | `6b` | 评分 `score.ts` 校准 + 改难度后 `feel` 过期,**只出方案不改 src** |
| `perf/v4-split` | 未知 | 懒加载 `/badges` `/insights`,主包 488.62 → **470.93 kB**,待验收 |
| `fix/gym-normalize` | `6b` | 已合入并上线,分支可删 |

## 4. 待办(按优先级)

### 4.1 `workers.dev` 同步(唯一线上不一致,用户能直接感知)
- 手动发:`git checkout main && npm ci && npm run build && npx wrangler deploy`(Node 22,`wrangler.jsonc` 已配好,不用改)
- **根治**:在 Cloudflare 控制台接 Git 集成(生产分支 `main`、构建 `npm run build`、输出 `dist`),以后推 main 自动发
- **网络实测(2026-12-08)**:`api.cloudflare.com` **通**(3 次探测 0.85–1.03s,返回 400 = 未带 token,正常);`workers.dev` 域名**不通**(DNS 投毒,`face:b00c` 段)。所以**能发、发完验不了**,要用户在手机上确认。
- 两个域名 localStorage 隔离,数据不互通。

### 4.2 其它
1. **`chore/data-quality` 方案复核**(6b 出方案后)
2. **云同步**:前置条件一个都没有(`updatedAt`/墓碑/设备 ID/备份 v3),第一步是**方案 + 费用估算**,需用户批准成本
3. **V4 Phase 2**:记录页重排、AI 分析、搭子/社区(现在只有「即将上线」占位)
4. 字体子集化、备份提醒卡首屏被底栏压住、导入弹窗「将丢弃…」是否也加橙框
5. **偶发 `1 failed`**:30 次未复现,交接 §6 留了抓现场的命令

## 5. 纪律与坑(全是今天踩过的)

1. **`pre-push` 钩子拦主干**:只允许从 `/home/h-youmimier/code/sendit` 推 `main`/`v2-dev`,否则 `SENDIT_ALLOW_MAIN_PUSH=1`。**别删钩子**,副本在 `docs/tools/git-hooks/pre-push`(不进 git,换机器要重装)。
2. **只删自己建的 worktree**。今天有四个目录被别的会话删掉过。
3. **推成功 ≠ 部署成功**:今天一次正式发布被别人的 `workflow_dispatch` 取消(`concurrency` 组),线上停在旧版。**发版后必须 `curl` 线上 bundle 核对新代码标记**,别只看 Actions 绿。已加 `if: github.ref == 'refs/heads/main'` + `cancel-in-progress: false` 修掉。
4. **验收不信自述**:自己跑 tsc/test/build + 真实浏览器。**测试要能失败**——`6b` 用变异测试证明脚本有效(把功能改坏,看它红不红),这比"跑绿了"值钱。
5. **演示数据下首页备份提醒永远不出现**(`shouldRemindBackup` 对 `isDemo` 返回 false),用演示数据验 R3-C 会以为没做。
6. **自动化选择器先限定容器再按文本找**:全局 `get_by_role(name=/FLASH/)` 会命中历史里的 FLASH 线路行,点下去打开的是「编辑这条线」。
7. **`ClimbRow` 的行没有 `aria-label`**(为把 `label-content-name-mismatch` 归零特意去掉的),别为测试加回去。
8. **Artifact 工具在本机发不出来**(网关凭证),要给手机看页面就用局域网:`python3 -m http.server 8899 --bind 0.0.0.0`,地址 `http://192.168.50.186:8899/`。
9. **文档里引用的远端分支可能已合并删除**,`git checkout` 失败先 `git ls-remote --heads origin`,别挨个改文档。

## 6. 可复用的东西

- `docs/tools/gym-accept.py` —— 岩馆名归一验收脚本(含反向用例;在修复前版本上会 FAIL,这是有意的)
- `docs/tools/iphone-check.html` —— 19 条 iPhone 真机清单(勾选存 localStorage,可复制结果)
- `docs/tools/visual-verify.py` —— 视觉判据(已按 V4 新色板重定)
- `docs/handoff/w2-selfcheck.py` —— 记录流自检(84 条断言,含变异测试验证过的盲区修复)

## 7. 本会话结束会消失的

- 局域网清单服务器(8899)—— HTML 已入库,重起即可
- `/tmp` 下的临时脚本与截图 —— 有用的已复制进 `docs/tools/`
