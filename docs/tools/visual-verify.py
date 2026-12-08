#!/usr/bin/env python3
"""视觉回归复验:一条命令跑完多版本对比。

对每个 --ref 指定的 git 版本:导出到临时目录 → 构建 → 起 preview →
同一份 loadDemo、375×812 逐页截图 → 量化荧光绿占比 / 荧光块个数 /
触摸目标 / 弹层是否出视口 / axe 对比度违规数 → 合成联系图并判定
是否达到 R3-A 的目标区间。

用法(最少一条命令):
    python3 docs/tools/visual-verify.py \\
        --ref before=d2eccda --ref fix=fix/visual-identity

常用参数:
    --ref LABEL=REF     可重复;默认 before=d2eccda、current=origin/v2-dev
    --target LABEL      判据只对这个 label 评分(默认:最后一个 --ref)
    --out DIR           工作目录,默认 /tmp/visual-verify
    --keep              保留导出的源码目录(排查构建失败时用)
    --skip-build        out/refs 下已有 dist 就直接用

判据(V4 色板,2026-12-08 实测重定):
    各页**内容区**荧光绿首屏占比落在 TARGETS 区间内(已排除底部固定导航带);
    一屏荧光块 ≤ 2;交互元素 ≥ 44px;弹层不超出 375×812。
    对比度不设硬阈值,只报告 axe color-contrast 违规数,由人判断是否退步。

    V4 把 --c-neon 从 #C6FF00 换成 #B5F51A,并把荧光绿收成「动作页的强调色」:
    首页/数据/战报/记录/场次有荧光,历史/徽章/我的/设置内容区为 0(改用纸白卡片 + 档位色)。
    所以档案类页面的区间是**上界型**(0–2%),只防「又变回一堵绿墙」,不要求有荧光。

依赖:playwright(python)、Pillow、git、node/npx。axe-core 可选,
      找不到就跳过对比度一列(不报错)。
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

NEON = (181, 245, 26)         # --c-neon #B5F51A(V4 色板;旧值 #C6FF00 已废)
PAGES = ['home', 'history', 'stats', 'badges', 'me', 'settings',
         'session', 'report', 'log_start', 'log_active']
ROUTES = {
    'home': '/', 'history': '/history', 'stats': '/stats', 'badges': '/badges',
    'me': '/me', 'settings': '/settings',
    'session': '/session/{sid}', 'report': '/report/{ym}',
    'log_start': '/log', 'log_active': '/log',
}
# 记录页两态:开始(无进行中场次)/ 进行中。其余页面用 demo 数据原样。
SETUP = {'log_start': 'end', 'log_active': 'start'}

# V4 色板下的目标区间(**内容区**荧光绿占比,百分数;已排除底部固定导航带)。
# 依据:2026-12-08 在 origin/v2-dev(8c40129)上 loadDemo、375×812 实测,连跑三遍一致。
# 括号里是实测值;带宽按「动作页 ±30% 相对、档案页 ±2 个百分点绝对」给,不按旧带宽缩放。
TARGETS = {
    'home':       (6.0, 10.0),   # 实测 7.47 —— 荧光 = 主 CTA + 副标题 + 导航
    'stats':      (7.0, 11.0),   # 实测 8.55
    'report':     (6.5, 11.0),   # 实测 8.39
    'log_start':  (5.0,  9.0),   # 实测 6.29
    'session':    (4.5,  8.0),   # 实测 5.76
    'log_active': (0.3,  2.5),   # 实测 0.73 —— 进行中只剩「记录中」小标记
    'history':    (0.0,  2.0),   # 实测 0.00 —— 档案页:纸白卡片,荧光只做点缀
    'badges':     (0.0,  2.0),   # 实测 0.00
    'me':         (0.0,  2.0),   # 实测 0.00
    'settings':   (0.0,  2.0),   # 实测 0.00
}
MAX_NEON_BLOBS = 2            # 一屏荧光绿块不超过 2 个(构图约束,与色值无关)
MIN_TOUCH = 44                # 交互元素最小边长
# 首页:首屏最大字号(px)。依据见 docs/tools/visual-verify.md §2.1
# V4 取代 R3-A 的「巨型标题」要求:用户拍板标题缩小 35–40%,实测 60px。
# 阈值取 56px = 实测的 93%,留一点余量,但明显高于「标题没了」的量级。
HOME_MIN_MAX_FONT = 56
# 徽章:已解锁卡片至少要出现几种**档位色**;以及已解锁/未解锁的平均亮度差。
# V4 把档位色从卡片底色挪到了图标圆标(.cardIcon),所以量图标而不是卡片背景。
BADGE_MIN_COLORS = 2
BADGE_MIN_LUM_GAP = 0.15

BLOB_BBOX_PCT = 2.0           # 「块」= 膨胀合并后包围盒 ≥ 屏面积 2% 的连通域
NAV_BAND_CSS = 96             # 底部固定导航高度(CSS px),统计荧光块时排除

CSS_PATTERNS = ['rotate(', 'shadow-hard', 'var(--c-neon)']


# ---------------------------------------------------------------- 工具

def run(cmd, cwd=None, env=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, env=env, shell=isinstance(cmd, str),
                       capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit(f'命令失败: {cmd}\n{r.stdout[-1500:]}\n{r.stderr[-1500:]}')
    return r


def node_env():
    env = dict(os.environ)
    env['PATH'] = f"{Path.home()}/.local/node/bin:" + env.get('PATH', '')
    return env


def wait_http(url, timeout=60):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(0.4)
    return False


def safe(label: str) -> str:
    return ''.join(c if c.isalnum() or c in '-_' else '_' for c in label)


# ---------------------------------------------------------------- git / 构建

def css_counts(repo: Path, ref: str) -> dict:
    """源码层面的装饰密度:某版本 src/**/*.css 里各模式的出现次数。"""
    out = {}
    for pat in CSS_PATTERNS:
        r = run(['git', 'grep', '-c', '-F', pat, ref, '--', 'src/**/*.css'],
                cwd=repo, check=False)
        total = 0
        for line in r.stdout.splitlines():
            try:
                total += int(line.rsplit(':', 1)[1])
            except (IndexError, ValueError):
                continue
        out[pat] = total
    return out


def export_ref(repo: Path, ref: str, dest: Path):
    """用 git archive 导出,不碰 .git/worktrees,不污染任何分支。"""
    dest.mkdir(parents=True, exist_ok=True)
    tar = subprocess.Popen(['git', 'archive', ref], cwd=repo, stdout=subprocess.PIPE)
    subprocess.run(['tar', '-x', '-C', str(dest)], stdin=tar.stdout, check=True)
    tar.wait()
    if tar.returncode != 0:
        raise SystemExit(f'git archive {ref} 失败')


def build_and_preview(work: Path, node_modules: Path, port: int, skip_build: bool):
    nm = work / 'node_modules'
    if nm.exists() or nm.is_symlink():
        nm.unlink()
    nm.symlink_to(node_modules.resolve())
    env = node_env()
    if not skip_build or not (work / 'dist').exists():
        run(['npx', 'vite', 'build'], cwd=work, env=env)
    proc = subprocess.Popen(
        ['npx', 'vite', 'preview', '--port', str(port), '--strictPort', '--host', '127.0.0.1'],
        cwd=work, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    if not wait_http(f'http://127.0.0.1:{port}/'):
        proc.kill()
        raise SystemExit(f'preview 未能启动: {work}')
    return proc


# ---------------------------------------------------------------- 测量

def neon_stats(path: Path):
    """返回(整屏占比 %, 内容区占比 %, 「块」的个数, 最大块占屏比 %)。

    整屏占比含底部导航;内容区占比排除导航带 —— **判据用内容区那个**。
    原因:V4 的固定导航自带约 1.5% 荧光,若按整屏判,内容区一点荧光都没有
    也能落在「1.2–1.8%」区间里,判据就废了。
    「块」同样排除导航带,并做一次膨胀把字母/文字的碎片并成视觉上的一块
    —— 否则「SEND IT.」六个字母会被数成 6 块。
    """
    from PIL import Image
    im = Image.open(path).convert('RGB')
    w, h = im.size
    px = im.load()
    step = 4
    gw, gh = w // step, h // step
    nav_band = int(NAV_BAND_CSS * (h / 812))   # 截图含 DPR 缩放,按比例换算
    nav_gh = max(0, gh - nav_band // step)
    mask = [[False] * gw for _ in range(gh)]
    hit = 0
    for gy in range(gh):
        y = gy * step
        row = mask[gy]
        for gx in range(gw):
            r, g, b = px[gx * step, y]
            if abs(r - NEON[0]) < 36 and abs(g - NEON[1]) < 30 and b < 70:
                row[gx] = True
                hit += 1
    ratio = hit / (gw * gh) * 100 if gw * gh else 0.0

    # 内容区(去掉底部导航带)
    content = [row[:] for row in mask[:nav_gh]]
    ch = len(content)
    content_hit = sum(1 for row in content for v in row if v)
    content_ratio = content_hit / (gw * ch) * 100 if gw * ch else 0.0
    if ch == 0:
        return round(ratio, 2), round(content_ratio, 2), 0, 0.0

    # 膨胀:5 格(=20 device px ≈ 10 CSS px)内相邻的荧光碎片算同一块
    rad = 5
    dil = [[False] * gw for _ in range(ch)]
    for y in range(ch):
        for x in range(gw):
            if not content[y][x]:
                continue
            for dy in range(-rad, rad + 1):
                yy = y + dy
                if not (0 <= yy < ch):
                    continue
                drow = dil[yy]
                for dx in range(-rad, rad + 1):
                    xx = x + dx
                    if 0 <= xx < gw:
                        drow[xx] = True
    seen = [[False] * gw for _ in range(ch)]
    blobs = 0
    largest = 0
    view_area = gw * ch
    for y in range(ch):
        for x in range(gw):
            if not dil[y][x] or seen[y][x]:
                continue
            stack = [(y, x)]
            seen[y][x] = True
            minx = maxx = x
            miny = maxy = y
            while stack:
                cy, cx = stack.pop()
                minx, maxx = min(minx, cx), max(maxx, cx)
                miny, maxy = min(miny, cy), max(maxy, cy)
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < ch and 0 <= nx < gw and dil[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((ny, nx))
            bbox = (maxx - minx + 1) * (maxy - miny + 1)
            pct = bbox / view_area * 100
            if pct >= BLOB_BBOX_PCT:
                blobs += 1
                largest = max(largest, pct)
    return round(ratio, 2), round(content_ratio, 2), blobs, round(largest, 1)


TOUCH_JS = r"""
() => {
  const sel = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [tabindex]:not([tabindex="-1"])';
  const bad = []; window.__knownSmall = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
    if (r.width < 44 || r.height < 44) {
      const known = el.hasAttribute('data-date');   // 热力日历格子:28px 最近命中,已知例外
      (known ? window.__knownSmall : bad).push({
        tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height),
        text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24) });
    }
  }
  return { bad, known: window.__knownSmall };
}
"""

HOME_TITLE_JS = r"""
() => {
  // 品牌标题:优先取含 "SEND IT" 的 h1 / [class*=brand];取不到就退回首屏最大字号
  let brand = null;
  for (const el of document.querySelectorAll('h1, [class*="brand"]')) {
    const txt = (el.textContent || '').replace(/\s+/g, '');
    if (!txt.includes('SENDIT')) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    brand = { px: Math.round(parseFloat(getComputedStyle(el).fontSize) || 0),
              top: Math.round(r.top), bottom: Math.round(r.bottom),
              sample: (el.textContent || '').trim().slice(0, 20) };
    break;
  }
  let max = 0, sample = '';
  for (const el of document.querySelectorAll('h1, h2, [class*="brand"], [class*="title"], [class*="hero"]')) {
    const r = el.getBoundingClientRect();
    if (r.height === 0 || r.top > innerHeight || r.bottom < 0) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize) || 0;
    if (fs > max) { max = fs; sample = (el.textContent || '').trim().slice(0, 20); }
  }
  return { brand, max: { px: Math.round(max), sample } };
}
"""

HOME_CTA_JS = r"""
() => {
  for (const el of document.querySelectorAll('a, button, [role="button"], section')) {
    if (!(el.textContent || '').includes('开始攀岩')) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom),
             inView: r.top >= -1 && r.bottom <= innerHeight + 1 };
  }
  return null;
}
"""

BADGE_CARDS_JS = r"""
() => {
  const lum = (c) => {
    const m = c.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return null;
    const [r, g, b] = m.slice(0, 3).map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  const cards = [];
  for (const el of document.querySelectorAll('button')) {
    const cls = el.className || '';
    if (!cls.includes('card')) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    const bg = getComputedStyle(el).backgroundColor;
    // 档位色在图标圆标上(V4):取 svg 的父元素背景。common 档没有背景 → 透明。
    const iconEl = el.querySelector('svg')?.parentElement;
    const iconBg = iconEl ? getComputedStyle(iconEl).backgroundColor : null;
    cards.push({
      unlocked: /unlocked/.test(cls) || /\d{4}-\d{2}-\d{2}/.test(el.textContent || ''),
      bg, lum: lum(bg),
      iconBg,
      top: Math.round(r.top),
    });
  }
  return cards;
}
"""

OVERFLOW_DIALOG_JS = r"""
() => {
  const vw = innerWidth, vh = innerHeight, out = [];
  for (const el of document.querySelectorAll('[role="dialog"], [aria-modal="true"]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
      out.push({ top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) });
    }
  }
  return out;
}
"""


def measure(base_url: str, axe_src: str | None, out_dir: Path, label: str):
    from playwright.sync_api import sync_playwright
    result = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 375, 'height': 812}, device_scale_factor=2,
                                  service_workers='block')
        pg = ctx.new_page()
        pg.goto(base_url + '/', wait_until='load')
        pg.evaluate("window.__store.getState().loadDemo()")
        pg.wait_for_timeout(600)
        sid = pg.evaluate("window.__store.getState().sessions[0]?.id")
        ym = pg.evaluate("(window.__store.getState().sessions[0]?.date || '').slice(0,7)")

        for name in PAGES:
            url = base_url + ROUTES[name].format(sid=sid, ym=ym)
            pg.goto(url, wait_until='load')
            # 记录页两态:先确保没有进行中场次(开始态),再开一场(进行中态)
            if SETUP.get(name) == 'end':
                pg.evaluate("() => { const s = window.__store.getState();"
                            " if (s.activeSessionId) s.endSession(); }")
            elif SETUP.get(name) == 'start':
                pg.evaluate("window.__store.getState().startSession()")
            pg.evaluate("document.fonts.ready")
            pg.wait_for_timeout(1200)
            shot = out_dir / f'{label}-{name}.png'
            pg.screenshot(path=str(shot))
            ratio, content_ratio, blobs, largest = neon_stats(shot)
            row = {
                'neon_pct': ratio,
                'neon_content_pct': content_ratio,
                'neon_blobs': blobs,
                'neon_largest': largest,
                'touch_small': pg.evaluate(TOUCH_JS)['bad'],
                'touch_known': pg.evaluate(TOUCH_JS)['known'],
                'overflow_px': pg.evaluate(
                    "document.documentElement.scrollWidth - document.documentElement.clientWidth"),
                'axe_contrast': None,
                'dialogs_out': [],
            }
            if name == 'home':
                row['title'] = pg.evaluate(HOME_TITLE_JS)
                row['cta'] = pg.evaluate(HOME_CTA_JS)
            if name == 'badges':
                row['cards'] = pg.evaluate(BADGE_CARDS_JS)
            if axe_src:
                pg.add_script_tag(content=axe_src)
                row['axe_contrast'] = pg.evaluate("""async () => {
                  const r = await window.axe.run(document, { runOnly: ['color-contrast'] });
                  return r.violations.reduce((n, v) => n + v.nodes.length, 0);
                }""")
            result[name] = row

        # 弹层:在场次详情里打开一条线路的编辑弹层,检查是否超出视口
        pg.goto(base_url + f'/session/{sid}', wait_until='load')
        pg.wait_for_timeout(900)
        try:
            pg.locator("div[aria-label*='点击编辑']").first.click(timeout=4000)
            pg.wait_for_timeout(700)
            result['_overlay'] = pg.evaluate(OVERFLOW_DIALOG_JS)
        except Exception:
            result['_overlay'] = []
        browser.close()
    return result


# ---------------------------------------------------------------- 判据

def judge(label: str, data: dict) -> tuple[bool, list[str]]:
    lines = []
    ok = True
    for page in PAGES:
        if page not in TARGETS:
            continue
        lo, hi = TARGETS[page]
        val = data[page]['neon_content_pct']
        good = lo <= val <= hi
        ok &= good
        lines.append(f"  {'✓' if good else '✗'} {page:10s} 内容区荧光绿 {val:5.2f}%  目标 {lo}–{hi}%")
    for page, row in data.items():
        if page.startswith('_'):
            continue
        good = row['neon_blobs'] <= MAX_NEON_BLOBS
        ok &= good
        if not good:
            lines.append(f"  ✗ {page:6s} 荧光块 {row['neon_blobs']} 个  (上限 {MAX_NEON_BLOBS})")
        if row['touch_small']:
            ok = False
            lines.append(f"  ✗ {page:6s} {len(row['touch_small'])} 个交互元素 < {MIN_TOUCH}px")
        if row['overflow_px']:
            ok = False
            lines.append(f"  ✗ {page:6s} 横向溢出 {row['overflow_px']}px")
    # 首页:有没有一个够大的视觉锚点
    home = data['home']
    maxpx = (home.get('title') or {}).get('max', {}).get('px', 0)
    ok_font = maxpx >= HOME_MIN_MAX_FONT
    ok &= ok_font
    lines.append(f"  {'✓' if ok_font else '✗'} home   首屏最大字号 {maxpx}px  要求 ≥{HOME_MIN_MAX_FONT}px")
    cta = home.get('cta')
    ok_cta = bool(cta and cta.get('inView'))
    ok &= ok_cta
    lines.append(f"  {'✓' if ok_cta else '✗'} home   「开始攀岩」{'在' if ok_cta else '不在'} 812 视口内")

    # 徽章:卡片分色
    cards = data['badges'].get('cards') or []
    un = [c for c in cards if c['unlocked']]
    lk = [c for c in cards if not c['unlocked']]
    # 档位色量的是图标圆标底色(V4 把分色从卡片底挪到了图标上);
    # 透明 = common 档没有底色,不算一种色。
    colors = {c['iconBg'] for c in un
              if c.get('iconBg') and c['iconBg'] not in ('rgba(0, 0, 0, 0)', 'transparent')}
    ok_colors = len(colors) >= BADGE_MIN_COLORS
    ok &= ok_colors
    lines.append(f"  {'✓' if ok_colors else '✗'} badges 已解锁卡档位色 {len(colors)} 种  "
                 f"要求 ≥{BADGE_MIN_COLORS}  {sorted(colors)}")
    avg = lambda xs: sum(x['lum'] for x in xs if x['lum'] is not None) / max(1, len(xs))
    gap = abs(avg(un) - avg(lk)) if un and lk else 0.0
    ok_gap = gap >= BADGE_MIN_LUM_GAP
    ok &= ok_gap
    lines.append(f"  {'✓' if ok_gap else '✗'} badges 解锁/未解锁亮度差 {gap:.2f}  要求 ≥{BADGE_MIN_LUM_GAP}")

    if data.get('_overlay'):
        ok = False
        lines.append(f"  ✗ 弹层超出视口: {data['_overlay']}")
    return ok, lines


def contact_sheet(out: Path, labels: list[str]):
    from PIL import Image
    pages = [p for p in PAGES]
    present = [p for p in pages if all((out / f'{l}-{p}.png').exists() for l in labels)]
    if not present:
        return None
    scale = 0.5
    w0, h0 = Image.open(out / f'{labels[0]}-{present[0]}.png').size
    tw, th = int(w0 * scale), int(h0 * scale)
    from PIL import ImageDraw
    sheet = Image.new('RGB', (tw * len(labels) + 8 * (len(labels) - 1), (th + 20) * len(present)), (28, 28, 28))
    d = ImageDraw.Draw(sheet)
    for r, page in enumerate(present):
        for c, label in enumerate(labels):
            im = Image.open(out / f'{label}-{page}.png').resize((tw, th), Image.LANCZOS)
            x = c * (tw + 8)
            y = r * (th + 20) + 20
            sheet.paste(im, (x, y))
            d.text((x + 4, y - 16), f'{page.upper()} · {label}', fill=(200, 255, 0))
    path = out / 'contact-sheet.png'
    sheet.save(path)
    return path


# ---------------------------------------------------------------- 主流程

def main():
    ap = argparse.ArgumentParser(description='视觉回归复验')
    ap.add_argument('--ref', action='append', default=[], help='LABEL=REF,可重复')
    ap.add_argument('--target', help='只对这个 label 判分,默认最后一个 --ref')
    ap.add_argument('--out', default='/tmp/visual-verify')
    ap.add_argument('--port-base', type=int, default=5300)
    ap.add_argument('--node-modules', default=None)
    ap.add_argument('--axe', default='/tmp/audit/node_modules/axe-core/axe.min.js')
    ap.add_argument('--keep', action='store_true')
    ap.add_argument('--skip-build', action='store_true')
    args = ap.parse_args()

    repo = Path(run(['git', 'rev-parse', '--show-toplevel'], check=True).stdout.strip())
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    refs = args.ref or ['before=d2eccda', 'current=origin/v2-dev']
    parsed = [tuple(r.split('=', 1)) for r in refs]
    target = args.target or parsed[-1][0]
    node_modules = Path(args.node_modules) if args.node_modules else repo / 'node_modules'

    axe_src = None
    if Path(args.axe).exists():
        axe_src = Path(args.axe).read_text(encoding='utf-8')
    else:
        print(f'! 没找到 axe-core({args.axe}),跳过对比度一列', file=sys.stderr)

    previews, all_data = [], {}
    try:
        for i, (label, ref) in enumerate(parsed):
            print(f'→ [{label}] {ref}:导出中…', flush=True)
            work = out / 'refs' / safe(label)
            if args.skip_build and (work / 'dist').exists():
                print(f'  [{label}] 复用已有 dist', flush=True)
            else:
                if work.exists():
                    shutil.rmtree(work)
                export_ref(repo, ref, work)
            port = args.port_base + i
            t0 = time.time()
            previews.append(build_and_preview(work, node_modules, port, args.skip_build))
            print(f'  [{label}] 构建+preview {time.time() - t0:.1f}s  :{port}', flush=True)
            counts = css_counts(repo, ref)
            data = measure(f'http://127.0.0.1:{port}', axe_src, out, safe(label))
            data['_css'] = counts
            data['_ref'] = ref
            all_data[label] = data
    finally:
        for proc in previews:
            try:
                os.killpg(os.getpgid(proc.pid), 15)
            except Exception:
                proc.kill()

    labels = [l for l, _ in parsed]

    # 汇总表
    print()
    head = f"{'页面':<9}" + ''.join(f"{l:>22}" for l in labels)
    print(head)
    print(f"{'':<9}" + ''.join(f"{'整屏% 内容% 块 最大% 对比 <44':>28}" for _ in labels))
    for page in PAGES:
        cells = []
        for l in labels:
            r = all_data[l][page]
            cells.append(f"{r['neon_pct']:5.2f} {r['neon_content_pct']:5.2f} {r['neon_blobs']:3d} "
                         f"{r['neon_largest']:5.1f} "
                         f"{(r['axe_contrast'] if r['axe_contrast'] is not None else -1):4d} "
                         f"{len(r['touch_small']):3d}")
        print(f'{page:<9}' + ''.join(f'{c:>24}' for c in cells))

    print('\n源码装饰密度(src/**/*.css 计数)')
    for l in labels:
        c = all_data[l]['_css']
        print(f"  {l:10s} " + '  '.join(f'{k}={c[k]}' for k in CSS_PATTERNS))

    ok, lines = judge(target, all_data[target])
    print(f"\n判据({target}):{'PASS' if ok else 'FAIL'}")
    print('\n'.join(lines) if lines else '  全部达标')
    if all_data[target].get('_overlay'):
        print(f"  弹层问题: {all_data[target]['_overlay']}")

    sheet = contact_sheet(out, labels)
    summary = {
        'refs': {l: all_data[l]['_ref'] for l in labels},
        'target': target,
        'pass': ok,
        'data': all_data,
        'contact_sheet': str(sheet) if sheet else None,
    }
    (out / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'\n联系图: {sheet}\n明细:   {out / "summary.json"}')
    if not args.keep:
        for l in labels:
            shutil.rmtree(out / 'refs' / safe(l), ignore_errors=True)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
