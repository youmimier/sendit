# `/session/:id` 的「全部视频 →」命中区 52×14 → 68×44

**分支**:`fix/v2-video-link-hit`(基线 `origin/v2-dev` = c976789)
**来源**:`docs/handoff/v2-audit.md` §7.3 收尾复验里唯一一个确认为问题的触摸目标。

## 问题

`src/features/video/SessionFilmStrip.tsx` 的「全部视频 →」是普通文字链:
`SessionFilmStrip.module.css` 里 `.allLink` 只有字号和颜色,链接盒子 **52×14**,
纵向远低于 QUALITY 要求的 44px。

## 改法

只动 CSS(`.allLink`):

```css
display: inline-flex; align-items: center; justify-content: flex-end;
min-height: 44px; min-width: 44px;
margin-block: -15px;   /* 抵消多出来的高度,标题行行高不变 */
padding-inline: 8px; margin-right: -8px;
```

- 字号仍是 10px,**视觉一模一样**;负外边距让 `本场视频 / 只在这台手机上 / 全部视频 →` 这一行的
  行高保持 28px,标题与下面胶片条的相对位置不变。
- 没有用 `::after` 撑命中区,是因为那样元素自身的盒子还是 14px,自检脚本和 axe 的 target-size
  类工具都会继续报它;这里直接把**元素本身**做成 44px。
- 命中区左右各多 8px,和左边「只在这台手机上」那段提示有轻微重叠,但那段不是可点元素,不会抢点击。

## 验证(375×812,演示数据)

- 触摸目标扫描(`a[href]` / `button` / `[role=button]` / `input` / `[tabindex]`):`/session/:id` **0 个 <44px**(改前 1 个,52×14)。
- 链接实测 **68×44**;标题行高度仍是 **28px**(和改前一致),截图对比无视觉变化。
- axe:该页 **0 违规**。
- `tsc` 干净、`npm run build` 无 warning、`npm test` **320 passed**。

## 剩下的同名单

`/stats` 热力格子 23×23(设计上 28px 最近命中)仍待主控拍板,本条没有动。
