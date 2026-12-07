# R3-A · 视觉回归修复(C 折中)

**分支**:`fix/visual-identity`(基于 `origin/v2-dev` @ `13a8be8`)
**范围**:只改 CSS 与本文档,未动 `.tsx` 业务逻辑、store、lib、Sheet/Toast 行为。

## ① 根因与改法

R1 审查结论:V3 把共享 `Card` 的 2px/3px 描边与 `--shadow-hard` 去掉了,`.black` 又换成 graphite,导致全站变平。

- `src/ui/Card.module.css`
  - `.card` 恢复 `2px solid var(--c-black)` + `var(--shadow-hard)`(4px 硬阴影,无模糊)。
  - `.black` 恢复 `--c-ink` 底、纸白描边、`4px 4px 0 var(--c-neon)` 硬阴影。
  - `.clickable` 与 active 位移同步到 4px。
- 首页 `Home.module.css`:主 CTA 加高到 96px,作为首屏唯一的荧光大块;最近一次卡片补 2px 黑边 + 硬阴影。
- 数据 `Stats.module.css`:三个核心数字改成一条荧光绿数字带(2px 黑边 + 硬阴影,黑字),替代原来的细数字;标签统一 `--c-mute-on-light`。
- 徽章 `Badges.module.css`:顶部「已解锁 12/14」进度卡改为荧光绿撞色块(2px 黑边 + 硬阴影,黑字/纸白进度条),卡片保持纸白/深灰两档与 tier 角标。
- 历史 `SessionTicket.module.css`:记录卡补 2px 黑边 + 2px 硬阴影,不改变两行结构与 80px 高度。
- `Sheet.module.css .subtitle`:当前 `13a8be8` 已经是 `--c-mute-on-light`(5.76:1),无需再改。

未恢复满屏旋转贴纸;全页 0 处旋转,荧光块每页 1 个(Home CTA / Stats 数字带 / Badges 进度卡)。

## ② 荧光绿像素占比(375×812 首屏,`#C6FF00` 邻域)

| 页面 | 改版前 d2eccda | 现在 13a8be8 | 修复后 | 目标 |
|---|---|---|---|---|
| 首页 | 15.95% | 7.22% | **11.11%** | 10–13 |
| 数据 | 14.69% | 2.34% | **9.01%** | 8–11 |
| 徽章 | 22.18% | 1.61% | **10.64%** | 8–14 |
| 历史 | 4.71% | 1.50% | 1.50% | — |
| 设置 | 3.16% | 1.51% | 1.51% | — |

三栏对比图:`/tmp/r3a/compare-3col.png`(左=改版前,中=现在,右=修复后)。

## ③ 门禁与自测

- `npx tsc --noEmit` ✅
- `npm test -- --run` ✅ 15 文件 / 320 条
- `npm run build` ✅ 无 warning
- 40 次路由 × 空/演示 × 375/390 扫描:0 横向溢出、0 控制台报错
- axe(首页/历史/数据/徽章/设置):**0 violations**
- 可点元素 <44px:**0**(排除底部导航)
- `/calendar`(种子数据)检查 Card 全局变化:0 溢出,墙卡片外观未被破坏

## ④ 已知取舍

- 徽章页的荧光块放在「已解锁进度」而不是整排卡片底色:12 张卡全上色会把面积推到 30%+,超出 C 折中上限;tier 仍用右上角小色块保留区分。
- 数据页把三个数字一起放进荧光带,而不是只放大一个数字:单数字块面积不足以达到 8%,整带更稳且标签仍可读(黑字/`--c-mute-on-light` 5.63:1)。
