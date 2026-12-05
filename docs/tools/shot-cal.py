#!/usr/bin/env python3
"""换线日历专用截图工具。

shot.py 只会 loadDemo/clearAll,而 loadDemo 会清空换线数据,
所以日历页要用 cal-seed.js 自己灌数据。

用法:
  python3 docs/tools/shot-cal.py URL OUT.png MODE [--click 文本] [--full] [--size 375x812]
    MODE: empty | wall | multi
    --click: 灌完数据后点一个按钮(按可访问名匹配),用来截表单 / 弹层
    --full:  整页截图

例:
  python3 docs/tools/shot-cal.py http://127.0.0.1:5107/calendar /tmp/cal-multi.png multi --full
  python3 docs/tools/shot-cal.py http://127.0.0.1:5107/calendar /tmp/cal-form.png wall --click "＋ 又换线了"
"""
import argparse
import pathlib

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('url')
    ap.add_argument('out')
    ap.add_argument('mode', nargs='?', default='multi')
    ap.add_argument('--click', action='append', default=None, help='可重复:依次点击这些按钮')
    ap.add_argument('--full', action='store_true')
    ap.add_argument('--size', default='375x812')
    ap.add_argument('--scroll', type=int, default=0, help='先滚到指定 y 再截')
    ap.add_argument('--fill', default=None, help='点完之后往 textarea 里填内容(批量粘贴自测用)')
    args = ap.parse_args()

    w, h = map(int, args.size.split('x'))
    seed = (HERE / 'cal-seed.js').read_text(encoding='utf-8')

    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'{m.type.upper()}: {m.text}') if m.type in ('error', 'warning') else None)
        pg.goto(args.url, wait_until='load')
        pg.evaluate(seed)
        info = pg.evaluate("window.__calSeed(%r)" % args.mode)
        pg.reload(wait_until='load')
        pg.evaluate('document.fonts.ready')
        pg.wait_for_timeout(900)

        if args.scroll:
            pg.evaluate('window.scrollTo(0, %d)' % args.scroll)
            pg.wait_for_timeout(350)

        for text in (args.click or []):
            pg.get_by_role('button', name=text, exact=False).first.click()
            pg.wait_for_timeout(600)

        # 最后再填文本:先点开弹层,里面才有 textarea
        if args.fill is not None:
            pg.locator('textarea').first.fill(args.fill)
            pg.wait_for_timeout(400)

        overflow = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        pg.screenshot(path=args.out, full_page=args.full)
        print(f'saved {args.out}  viewport={w}x{h} mode={args.mode} full={args.full} click={args.click}')
        print('seed:', info)
        print('horizontal overflow px:', overflow, '<-- 必须为 0' if overflow else '(ok)')
        print('console problems:', errs or 'none')
        b.close()


if __name__ == '__main__':
    main()
