# 主控交接单 · 给会话 8f09cf68

**来自**:`sendit-de`(原主控,2026-12-10 交回)
**主控**:会话 `8f09cf68-c6a0-4eac-a06c-7c8604634b63`(用户 2026-12-10 01:24 指定)
**先读**:`docs/handoff/MASTER-HANDOFF.md`(`v2-dev` `ee5e97e`)。§5 主控归属;§1 线上状态;§3 用户拍板;§4 待办。

---

## 1. 当前状态

- `main` = `a12be56`(R4 岩馆名归一已上线),`v2-dev` = `ee5e97e`;
- 主包 471.93 kB,无 chunk warning;`npm test` 18 文件 379 用例;`visual-verify.py` 全 PASS;
- 线上 bundle `assets/index-Dcjp7aU7.js`,Pages 部署正常。

**最近已上线**:R3-E 404 中文兜底 → V4 全面重构(换色板 `#111111 / #F1EFDF / #B5F51A`)→ 首页 44px + 徽章英文名 → 荧光判据按 V4 重定 → 包体拆层(`/badges` `/insights` 懒加载)→ R4 岩馆名归一。

## 2. 用户已拍板(别再问)

1. **上线策略:看着没问题就发**,不等 iPhone 真机 16 项;
2. 长按「记上去」复制:**保持删掉**;
3. 云同步:先不做,先手动备份;
4. V5:**方案 B(暗色收敛)**;浅色版 `46d3c41` 已归档 `archive/v5-light`,只存档不合并;
5. 数据质量:feel 过期选 **A**(改难度清空 + 提示);真实备份用户现在从手机导出 3–5 份;`gradeBase` 等有数据再改。

## 3. 待办

- ~~派 `fix/feel-stale`~~ **已由新主控完成**:`52d238c` 实现、`14649ab` 合入 `v2-dev`(改难度清空过期体感 + 提示重标);
- 等用户备份到了再校准评分(方法见 `docs/handoff/data-quality.md`);
- V5 实现:另一个窗口在 `feat/redesign-v5`(`46d3c41` 是浅色版,任务书 `docs/briefs/V5-redesign.md` 是方案 B),V5-0 在研,需要派单/验收;
- 云同步:先出方案 + 费用估算,用户批了才开发;
- iPhone 真机 16 项:不阻塞,建议测。

## 4. 窗口

- `sendit-21`:执行/复验,待命;
- `sendit-6b`:数据质量上下文,待命;
- `sendit-6e`:前端,知道 V5 工作树,待命;
- `sendit-52`:审查;`sendit-6b`:复验。

## 5. 纪律

- 主干只能从 `/home/h-youmimier/code/sendit` 推(`pre-push` 钩子拦其它 worktree),**别删钩子**;
- 合并前先看 `origin/v2-dev` 最新提交,别重复合;
- 门禁:tsc 0、379 用例、build 主包 <500 kB 无 warning、`visual-verify.py` PASS;别只看执行窗口自述;
- 合并/发布归主控;执行窗口只推自己分支。

## 6. 已知问题(不阻塞)

- 运行时错误页会带 2 条库自己的控制台 error(React + react-router),404 路径本身 0 error;
- 直接输入子路径返回 404 但内容正常渲染,是 Pages `404.html` 回退设计;
- 设置页橙色印章/撕纸边未收敛(在 V5 范围)。

## 7. 工作树(别乱删)

`sendit-dq`(chore/data-quality)、`sendit-gym`(fix/gym-normalize)、`sendit-v4-split`(feat/redesign-v5)、`sendit-w2`(chore/w2-selfcheck-sync)。
