#!/usr/bin/env python3
"""截图工具: shot.py URL OUT.png [demo|empty] [full] [WxH]
- demo: 载入演示数据;empty: 清空数据
- full: 整页截图
- WxH: 视口,默认 375x812
同时打印控制台错误与横向溢出检测。"""
import sys
from playwright.sync_api import sync_playwright

url, out = sys.argv[1], sys.argv[2]
rest = sys.argv[3:]
mode = next((a for a in rest if a in ('demo', 'empty')), 'demo')
full = 'full' in rest
size = next((a for a in rest if 'x' in a and a[0].isdigit()), '375x812')
w, h = map(int, size.split('x'))

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'{m.type.upper()}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.goto(url, wait_until='load')
    pg.evaluate("window.__store.getState().%s()" % ('loadDemo' if mode == 'demo' else 'clearAll'))
    pg.reload(wait_until='load')
    pg.evaluate("document.fonts.ready")
    pg.wait_for_timeout(1200)  # 等入场动画
    overflow = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    pg.screenshot(path=out, full_page=full)
    print(f'saved {out}  viewport={w}x{h} mode={mode} full={full}')
    print('horizontal overflow px:', overflow, '<-- 必须为 0' if overflow else '(ok)')
    print('console problems:', errs or 'none')
    b.close()
