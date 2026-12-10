#!/usr/bin/env python3
"""视觉回归复验:一条命令跑完多版本对比(支持 V5 方案 B / V4 兼容两套判据)。

对每个 --ref 指定的 git 版本:导出到临时目录 → 构建 → 起 preview →
同一份 loadDemo、375×812 逐页截图 → 量化荧光绿占比 / 荧光块个数 /
语义 token 生效 / 日常页去装饰 / 每屏焦点卡数 / 首页规范 / 记录页专注模式 /
触摸目标 / 横向溢出 / 弹层是否出视口 / 控制台报错与警告 / axe 对比度违规数 /
源码装饰密度与 token-lint 违规统计 → 合成联系图并按 --profile 判定 PASS/FAIL。

用法(最少一条命令):
    python3 docs/tools/visual-verify.py --ref current=origin/v2-dev

常用参数:
    --profile {v6,v5,v4} 验收判据版本,默认 v6(香蕉金 #FFD200);v5/v4 是历史兼容判据
    --ref LABEL=REF     可重复;默认 before=d2eccda、current=origin/v2-dev
    --target LABEL      判据只对这个 label 评分(默认:最后一个 --ref)
    --lint-dir DIR      可选,可重复;在判据中额外要求指定目录 token-lint 为 0
    --out DIR           工作目录,默认 /tmp/visual-verify
    --port-base PORT    preview 起始端口,默认 5300(--strictPort 独占不抢端口)
    --keep              保留导出的源码目录(排查构建失败或复用 dist 时用)
    --skip-build        out/refs 下已有 dist 就直接用

依赖:playwright(python)、Pillow、git、node/npx。axe-core 可选,
      找不到就跳过对比度一列并打印提示。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

NEON = (181, 245, 26)         # V4 的 --c-neon #B5F51A(荧光绿)
# V6 换了主色:--accent = --banana #FFD200(香蕉金)。判据按 profile 选色,别写死。
ACCENT_V6 = (255, 210, 0)     # --accent / --banana #FFD200
PAGES = ['home', 'history', 'stats', 'badges', 'me', 'settings',
         'session', 'report', 'log_start', 'log_active']
DAILY_PAGES = ['home', 'history', 'stats', 'badges', 'me', 'settings',
               'session', 'log_start']
HIGHLIGHT_PAGES = ['report']
ROUTES = {
    'home': '/', 'history': '/history', 'stats': '/stats', 'badges': '/badges',
    'me': '/me', 'settings': '/settings',
    'session': '/session/{sid}', 'report': '/report/{ym}',
    'log_start': '/log', 'log_active': '/log',
}
# 记录页两态:开始(无进行中场次)/ 进行中。其余页面用 demo 数据原样。
SETUP = {'log_start': 'end', 'log_active': 'start'}

# V4 色板下的目标区间(**内容区**荧光绿占比,百分数;已排除底部固定导航带)。
# 依据:2026-12-08 在 origin/v2-dev(8c40129)上 loadDemo、375×812 实测。
V4_TARGETS = {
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
TARGETS = V4_TARGETS  # 向后兼容别名

# V5 方案 B 内容区荧光绿上限:日常页 ≤ 10%,统计页/高光页保留合理上限(≤ 11%)。
V5_TARGETS = {
    'home':       (0.0, 10.0),
    'history':    (0.0, 10.0),
    'stats':      (0.0, 11.0),
    'badges':     (0.0, 10.0),
    'me':         (0.0, 10.0),
    'settings':   (0.0, 10.0),
    'session':    (0.0, 10.0),
    'report':     (0.0, 11.0),
    'log_start':  (0.0, 10.0),
    'log_active': (0.0, 10.0),
}

# V5 §2.1 冻结的 26 个语义 token(必须全部在 :root computed style 中非空)
V5_SEMANTIC_TOKENS = [
    '--surface-0', '--surface-1', '--surface-2', '--surface-sunken', '--surface-paper',
    '--text-1', '--text-2', '--text-on-paper-1', '--text-on-paper-2',
    '--accent', '--on-accent', '--send', '--flash', '--flash-on-paper',
    '--project', '--data', '--danger',
    '--line', '--line-strong', '--shadow-press',
    '--r-card', '--r-sheet', '--r-pill',
    '--dur-fast', '--dur', '--ease',
]

# V6 色板下的目标区间(**内容区强调色占比**,百分数;已排除底部固定导航带)。
# 依据:2026-12-10 在 origin/v2-dev(4b9976d)上 loadDemo、375×812 实测,连跑两遍一致。
# V6 把主色从荧光绿换成香蕉金 #FFD200,而且金色是**大面积英雄面**(战报 39%、数据 29%),
# 不再是 V4 那种「小面积强调」—— 所以带宽整体上移,不是旧带宽缩放。
V6_TARGETS = {
    'home':       (9.0, 15.0),   # 实测 11.97
    'stats':      (22.0, 36.0),  # 实测 28.65 —— 难度金字塔大面积金色
    'report':     (30.0, 48.0),  # 实测 39.27 —— 整张海报就是金色英雄面
    'log_start':  (16.0, 26.0),  # 实测 20.56
    'session':    (16.0, 27.0),  # 实测 21.18
    'badges':     (11.0, 18.0),  # 实测 14.17 —— 英雄卡 + 奖章圆
    'me':         (9.5, 16.0),   # 实测 12.45
    'history':    (0.0, 5.0),    # 实测 2.42 —— 档案页,金色只做点缀
    'log_active': (0.0, 3.0),    # 实测 0.96 —— 专注模式,金色几乎只剩小标记
    'settings':   (0.0, 2.0),    # 实测 0.33
}

MAX_NEON_BLOBS = 2            # 一屏强调色块不超过 2 个(构图约束,与色值无关)
MAX_FOCUS_CARDS_PER_SCREEN = 1  # V5:每屏 --surface-paper 焦点卡 ≤ 1 张
MIN_TOUCH = 44                # 交互元素最小边长
# V4 兼容阈值
HOME_MIN_MAX_FONT = 56
BADGE_MIN_COLORS = 2
BADGE_MIN_LUM_GAP = 0.15

BLOB_BBOX_PCT = 2.0           # 「块」= 膨胀合并后包围盒 ≥ 屏面积 2% 的连通域
# V6 把「块」的门槛提到 3%(≈90×90 CSS px)。原因:V6 的奖章圆是 2.2–2.4% 的小圆,
# 按 2% 算会被数成 4 个「块」,把「一屏最多 2 个色块」这条构图约束顶爆 —— 但那是
# 设计母题(贴纸奖章),不是「一堵色墙」。3% 能把「大色块」和「小圆章」分开:
# 实测 V6 各页 ≥3% 的块最多 2 个(场次 35.4/5.1、数据 62.2/5.2)。
BLOB_BBOX_PCT_V6 = 3.0
# 「块」还要求填充率 ≥10%:空心框(虚线边、描边)的包围盒很大但里面是空的,
# 不该算成「一块色」。实测 V6 场次页「拍一段」虚线框填充率只有 2.1%,
# 而所有实心色块都在 25% 以上 —— 10% 落在两者中间,留足余量。
BLOB_MIN_FILL = 0.10
NAV_BAND_CSS = 96             # 底部固定导航高度(CSS px),底栏可见时统计荧光块排除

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


# ---------------------------------------------------------------- git / 构建 / 静态扫描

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


_LINT_LINE_RE = re.compile(r'^(.+?):(\d+):\s+\[([a-z0-9-]+)\]\s+(.*)$')
_LINT_FILES_RE = re.compile(r'扫描\s+(\d+)\s+个\s+CSS\s+文件')


def token_lint_stats(repo: Path, work: Path) -> dict:
    """调用 docs/tools/token-lint.mjs 汇总目标版本 src/ 各目录的 token 违规数。"""
    lint_script = repo / 'docs' / 'tools' / 'token-lint.mjs'
    src_dir = work / 'src'
    if not lint_script.exists() or not src_dir.exists():
        return {'available': False, 'total': None, 'files': 0,
                'by_rule': {}, 'by_top_dir': {}, 'by_subdir': {}}

    # 用临时文件而非管道接收输出,避免 Node process.exit(1) 截断 >64KB stderr 缓冲区
    with tempfile.TemporaryFile(mode='w+t', encoding='utf-8') as tf:
        r = subprocess.run(
            ['node', str(lint_script), 'src'],
            cwd=work, env=node_env(), stdout=tf, stderr=tf, check=False,
        )
        tf.seek(0)
        combined = tf.read()
    by_rule: dict[str, int] = {'no-raw-color': 0, 'no-legacy-token': 0, 'no-zcool-bold': 0}
    by_top_dir: dict[str, int] = {}
    by_subdir: dict[str, int] = {}
    total = 0

    # 先初始化存在的顶层目录为 0,方便直接看出哪些目录已清零
    for entry in sorted(src_dir.iterdir()):
        if entry.is_dir():
            by_top_dir[f'src/{entry.name}'] = 0

    for line in combined.splitlines():
        m = _LINT_LINE_RE.match(line.strip())
        if not m:
            continue
        rel_file, _lineno, rule, _msg = m.groups()
        rel_norm = rel_file.replace('\\', '/')
        total += 1
        by_rule[rule] = by_rule.get(rule, 0) + 1
        parts = rel_norm.split('/')
        top = '/'.join(parts[:2]) if len(parts) >= 2 else parts[0]
        by_top_dir[top] = by_top_dir.get(top, 0) + 1
        sub = '/'.join(parts[:3]) if len(parts) >= 3 and parts[1] in ('pages', 'features') else top
        by_subdir[sub] = by_subdir.get(sub, 0) + 1

    fm = _LINT_FILES_RE.search(combined)
    files_scanned = int(fm.group(1)) if fm else 0
    return {
        'available': True,
        'exit_code': r.returncode,
        'files': files_scanned,
        'total': total,
        'by_rule': by_rule,
        'by_top_dir': dict(sorted(by_top_dir.items())),
        'by_subdir': dict(sorted(by_subdir.items())),
    }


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

def neon_stats(path: Path, exclude_nav: bool = True,
               color: tuple[int, int, int] = NEON,
               blob_min: float = BLOB_BBOX_PCT):
    """返回(整屏占比 %, 内容区占比 %, 「块」的个数, 最大块占屏比 %)。

    当底部导航可见(exclude_nav=True)时,内容区排除底部 NAV_BAND_CSS 导航带;
    当记录页进入专注模式隐藏底栏(exclude_nav=False)时,整屏即内容区。

    color / blob_min 由 profile 决定:V4 是荧光绿 #B5F51A + 2%,V6 是香蕉金 #FFD200 + 3%。
    """
    from PIL import Image
    im = Image.open(path).convert('RGB')
    w, h = im.size
    px = im.load()
    step = 4
    gw, gh = w // step, h // step
    nav_band = int(NAV_BAND_CSS * (h / 812)) if exclude_nav else 0
    nav_gh = max(0, gh - nav_band // step)
    mask = [[False] * gw for _ in range(gh)]
    hit = 0
    for gy in range(gh):
        y = gy * step
        row = mask[gy]
        for gx in range(gw):
            r, g, b = px[gx * step, y]
            if abs(r - color[0]) < 36 and abs(g - color[1]) < 30 and b < 70:
                row[gx] = True
                hit += 1
    ratio = hit / (gw * gh) * 100 if gw * gh else 0.0

    # 内容区(底栏可见时去掉底部导航带)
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
            solid = 0
            while stack:
                cy, cx = stack.pop()
                if content[cy][cx]:
                    solid += 1
                minx, maxx = min(minx, cx), max(maxx, cx)
                miny, maxy = min(miny, cy), max(maxy, cy)
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < ch and 0 <= nx < gw and dil[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((ny, nx))
            bbox = (maxx - minx + 1) * (maxy - miny + 1)
            pct = bbox / view_area * 100
            # 填充率 = 真强调色像素 / 包围盒面积。空心框(虚线边、描边)填充率极低,
            # 不该算成「一块色」—— 实测 V6 场次页「拍一段」虚线框只有 2.1%,
            # 而实心色块都在 25% 以上。
            fill = solid / bbox if bbox else 0.0
            if pct >= blob_min and fill >= BLOB_MIN_FILL:
                blobs += 1
                largest = max(largest, pct)
    return round(ratio, 2), round(content_ratio, 2), blobs, round(largest, 1)


TOKENS_JS = r"""
(tokens) => {
  const cs = getComputedStyle(document.documentElement);
  const values = {};
  const missing = [];
  for (const t of tokens) {
    const v = cs.getPropertyValue(t).trim();
    values[t] = v;
    if (!v) missing.push(t);
  }
  return { total: tokens.length, present: tokens.length - missing.length, missing, values };
}
"""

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

NAV_JS = r"""
() => {
  const nav = document.querySelector('nav[aria-label="主导航"]');
  const immersive = document.body.dataset.immersive === 'true';
  if (!nav) return { present: false, visible: false, immersive };
  const r = nav.getBoundingClientRect();
  const cs = getComputedStyle(nav);
  const visible = r.width > 0 && r.height > 0 &&
    cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0;
  return { present: true, visible, immersive, h: Math.round(r.height) };
}
"""

DECOR_JS = r"""
() => {
  const clsOf = (el) => {
    if (typeof el.className === 'string') return el.className;
    if (el.className && typeof el.className.baseVal === 'string') return el.className.baseVal;
    return '';
  };
  const isVis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0;
  };
  const hasDirectText = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim()) return true;
    }
    return false;
  };
  const sample = (el) => ({
    tag: el.tagName.toLowerCase(),
    cls: clsOf(el).trim().slice(0, 48),
    text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24),
  });

  const sticker = [], tape = [], torn = [], scribble = [], hand = [];
  let rotated = 0;

  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('nav[aria-label="主导航"]')) continue;
    if (!isVis(el)) continue;
    const tag = el.tagName.toLowerCase();
    const cls = clsOf(el);
    const cs = getComputedStyle(el);

    // 1. Sticker: 组件会写 inline --sticker-rot 且带 .sticker CSS module 类
    if ((el.style && el.style.getPropertyValue('--sticker-rot')) ||
        /(^|\s)_?sticker(?:_[a-zA-Z0-9]+(?:_\d+)?)?(?=$|\s)/i.test(cls)) {
      sticker.push(sample(el));
    }

    // 2. Tape: 组件会写 inline --tape-rot 且带 .tape 类
    if ((el.style && el.style.getPropertyValue('--tape-rot')) ||
        /(^|\s)_?tape(?:_[a-zA-Z0-9]+(?:_\d+)?)?(?=$|\s)/i.test(cls)) {
      tape.push(sample(el));
    }

    // 3. TornEdge: 固定特征 svg[viewBox="0 0 100 12"][preserveAspectRatio="none"]
    if (tag === 'svg' && el.getAttribute('viewBox') === '0 0 100 12' &&
        el.getAttribute('preserveAspectRatio') === 'none') {
      torn.push(sample(el));
    }

    // 4. Scribble: svg 带 .scribble 类
    if (tag === 'svg' && /(^|\s)_?scribble(?:_[a-zA-Z0-9]+(?:_\d+)?)?(?=$|\s)/i.test(cls)) {
      scribble.push(sample(el));
    }

    // 5. 手写体(Permanent Marker): 只检直接文本节点避免祖先重复计数
    if (hasDirectText(el) && /permanent\s+marker/i.test(cs.fontFamily || '')) {
      hand.push(sample(el));
    }

    // 6. 旋转装饰元素统计(排除 ≤28px 的小箭头/图标旋转,仅用于日常页 vs 高光页差异展示)
    const tf = cs.transform;
    if (tf && tf !== 'none' && tf.startsWith('matrix(')) {
      const nums = tf.slice(7, -1).split(',').map(Number);
      if (nums.length >= 4 && Math.abs(nums[1]) > 0.01) {
        const r = el.getBoundingClientRect();
        if (Math.max(r.width, r.height) > 28) rotated += 1;
      }
    }
  }

  return {
    sticker, tape, torn, scribble, hand, rotated,
    core_count: sticker.length + tape.length + torn.length + scribble.length,
    total_forbidden: sticker.length + tape.length + torn.length + scribble.length + hand.length,
  };
}
"""

FOCUS_CARDS_JS = r"""
() => {
  const PAPER = [241, 239, 223]; // --surface-paper / #F1EFDF
  const isPaperBg = (bg) => {
    const m = bg && bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if (!m) return false;
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    return a >= 0.85 &&
      Math.abs(r - PAPER[0]) <= 6 &&
      Math.abs(g - PAPER[1]) <= 6 &&
      Math.abs(b - PAPER[2]) <= 6;
  };

  const matched = [];
  const matchedSet = new Set();
  const sy = window.scrollY || 0;
  const vh = window.innerHeight || 812;

  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('nav[aria-label="主导航"], [role="dialog"], [aria-modal="true"], [role="status"]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0) continue;
    if (!isPaperBg(cs.backgroundColor)) continue;

    // 跳过已匹配焦点卡的后代,避免卡内嵌套纸白块重复计数
    let p = el.parentElement, nested = false;
    while (p) {
      if (matchedSet.has(p)) { nested = true; break; }
      p = p.parentElement;
    }
    if (nested) continue;

    const r = el.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    const area = w * h;
    // 大块面积焦点卡判别:排除小按钮/chip/徽章标签(宽≥140, 高≥64, 面积≥12000px²)
    if (w < 140 || h < 64 || area < 12000) continue;

    matchedSet.add(el);
    const cls = typeof el.className === 'string' ? el.className.trim().slice(0, 48) : '';
    matched.push({
      tag: el.tagName.toLowerCase(),
      cls,
      w, h, area,
      top: Math.round(r.top + sy),
      bottom: Math.round(r.bottom + sy),
      sample: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28),
    });
  }

  const countInWindow = (winTop) => {
    const winBot = winTop + vh;
    let n = 0;
    for (const c of matched) {
      const overlap = Math.min(c.bottom, winBot) - Math.max(c.top, winTop);
      if (overlap >= 32) n += 1;
    }
    return n;
  };

  const first_screen = countInWindow(0);
  let max_per_screen = first_screen;
  for (const c of matched) {
    max_per_screen = Math.max(max_per_screen, countInWindow(Math.max(0, c.top)));
  }

  return {
    total: matched.length,
    first_screen,
    max_per_screen,
    cards: matched.slice(0, 12),
  };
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
  // 优先找真正的可点击主按钮,再兜底 section
  const selectors = ['button, a[href], [role="button"]', 'section'];
  for (const sel of selectors) {
    for (const el of document.querySelectorAll(sel)) {
      const txt = (el.textContent || '').trim();
      if (!txt.includes('开始攀岩')) continue;
      const r = el.getBoundingClientRect();
      if (r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      return {
        tag: el.tagName.toLowerCase(),
        top: Math.round(r.top), bottom: Math.round(r.bottom),
        inView: r.top >= -1 && r.bottom <= innerHeight + 1,
      };
    }
  }
  return null;
}
"""

HOME_V5_JS = r"""
() => {
  const root = document.querySelector('main') || document.body;
  const text = (root.innerText || '');
  const matches = text.match(/SEND\s*IT\.?/gi) || [];

  const gears = [];
  for (const el of document.querySelectorAll('a, button, [role="button"]')) {
    if (el.closest('nav[aria-label="主导航"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0) continue;
    const href = el.getAttribute('href') || '';
    const label = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
    const cls = typeof el.className === 'string' ? el.className : '';
    const isSettingsHref = /(^|\/)settings([?#]|$)/.test(href);
    const isSettingsLabel = /设置/.test(label);
    const isGearClass = /(^|[\s_])gear([_\s]|$)/i.test(cls);
    if (isSettingsHref || isSettingsLabel || isGearClass) {
      gears.push({
        tag: el.tagName.toLowerCase(),
        href, label, cls: cls.trim().slice(0, 48),
      });
    }
  }

  return {
    send_it_count: matches.length,
    send_it_matches: matches,
    gear_buttons: gears,
  };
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


def summarize_decor(result: dict) -> dict:
    """汇总日常页与高光页的装饰数量差异。"""
    def agg(pages: list[str]) -> dict:
        totals = {'sticker': 0, 'tape': 0, 'torn': 0, 'scribble': 0, 'hand': 0,
                  'rotated': 0, 'core_count': 0, 'total_forbidden': 0, 'pages_with_decor': []}
        for p in pages:
            d = (result.get(p) or {}).get('decor') or {}
            for k in ('sticker', 'tape', 'torn', 'scribble', 'hand'):
                totals[k] += len(d.get(k) or [])
            totals['rotated'] += int(d.get('rotated') or 0)
            totals['core_count'] += int(d.get('core_count') or 0)
            totals['total_forbidden'] += int(d.get('total_forbidden') or 0)
            if d.get('total_forbidden', 0) > 0:
                totals['pages_with_decor'].append(p)
        return totals

    return {
        'daily': agg(DAILY_PAGES),
        'highlight': agg(HIGHLIGHT_PAGES),
    }


def measure(base_url: str, axe_src: str | None, out_dir: Path, label: str,
            accent: tuple[int, int, int] = NEON, blob_min: float = BLOB_BBOX_PCT):
    from playwright.sync_api import sync_playwright
    result = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 375, 'height': 812}, device_scale_factor=2,
                                  service_workers='block')
        pg = ctx.new_page()

        console_errors: list[str] = []
        console_warnings: list[str] = []
        page_errors: list[str] = []

        def _on_console(msg):
            txt = msg.text
            # service_workers='block' 是脚本自身为避免 SW 缓存污染注入的策略,跳过该框架提示
            if 'Service Worker registration blocked by Playwright' in txt:
                return
            if msg.type == 'error':
                console_errors.append(txt)
            elif msg.type == 'warning':
                console_warnings.append(txt)

        pg.on('console', _on_console)
        pg.on('pageerror', lambda err: page_errors.append(str(err)))

        pg.goto(base_url + '/', wait_until='load')
        pg.evaluate("window.__store.getState().loadDemo()")
        pg.wait_for_timeout(600)
        sid = pg.evaluate("window.__store.getState().sessions[0]?.id")
        ym = pg.evaluate("(window.__store.getState().sessions[0]?.date || '').slice(0,7)")

        # 语义 token 抽查(26 个 V5 语义 token)
        result['_tokens'] = pg.evaluate(TOKENS_JS, V5_SEMANTIC_TOKENS)

        for name in PAGES:
            ce0, cw0, pe0 = len(console_errors), len(console_warnings), len(page_errors)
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

            nav_info = pg.evaluate(NAV_JS)
            shot = out_dir / f'{label}-{name}.png'
            pg.screenshot(path=str(shot))
            ratio, content_ratio, blobs, largest = neon_stats(
                shot, exclude_nav=bool(nav_info.get('visible')), color=accent, blob_min=blob_min)
            touch = pg.evaluate(TOUCH_JS)
            row = {
                'neon_pct': ratio,
                'neon_content_pct': content_ratio,
                'neon_blobs': blobs,
                'neon_largest': largest,
                'touch_small': touch['bad'],
                'touch_known': touch['known'],
                'overflow_px': pg.evaluate(
                    "document.documentElement.scrollWidth - document.documentElement.clientWidth"),
                'axe_contrast': None,
                'dialogs_out': [],
                'nav': nav_info,
                'decor': pg.evaluate(DECOR_JS),
                'focus_cards': pg.evaluate(FOCUS_CARDS_JS),
                'console_errors': console_errors[ce0:] + page_errors[pe0:],
                'console_warnings': console_warnings[cw0:],
            }
            if name == 'home':
                row['title'] = pg.evaluate(HOME_TITLE_JS)
                row['cta'] = pg.evaluate(HOME_CTA_JS)
                row['home_v5'] = pg.evaluate(HOME_V5_JS)
            if name == 'badges':
                row['cards'] = pg.evaluate(BADGE_CARDS_JS)
            if axe_src:
                pg.add_script_tag(content=axe_src)
                row['axe_contrast'] = pg.evaluate("""async () => {
                  const r = await window.axe.run(document, { runOnly: ['color-contrast'] });
                  return r.violations.reduce((n, v) => n + v.nodes.length, 0);
                }""")
            result[name] = row

        result['_decor_summary'] = summarize_decor(result)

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

def _check_lint_dirs(data: dict, lint_dirs: list[str] | None) -> tuple[bool, list[str]]:
    if not lint_dirs:
        return True, []
    lint = data.get('_token_lint') or {}
    if not lint.get('available'):
        return False, ['  ✗ token-lint 不可用,无法校验 --lint-dir']
    ok = True
    lines = []
    by_top = lint.get('by_top_dir') or {}
    by_sub = lint.get('by_subdir') or {}
    for d in lint_dirs:
        norm = d.strip().rstrip('/').replace('\\', '/')
        if norm == 'src':
            cnt = int(lint.get('total') or 0)
        elif norm in by_sub:
            cnt = int(by_sub[norm])
        elif norm in by_top:
            cnt = int(by_top[norm])
        else:
            # 前缀聚合
            cnt = sum(v for k, v in by_sub.items() if k == norm or k.startswith(norm + '/'))
        good = cnt == 0
        ok &= good
        lines.append(f"  {'✓' if good else '✗'} token-lint({norm}) 违规 {cnt} 处  要求 0")
    return ok, lines


def judge_v4(label: str, data: dict, lint_dirs: list[str] | None = None) -> tuple[bool, list[str]]:
    """V4 兼容判据(保留原 2026-12-08 V4 全部检测与阈值)。"""
    lines = []
    ok = True
    for page in PAGES:
        if page not in V4_TARGETS:
            continue
        lo, hi = V4_TARGETS[page]
        val = data[page]['neon_content_pct']
        good = lo <= val <= hi
        ok &= good
        lines.append(f"  {'✓' if good else '✗'} {page:10s} 内容区荧光绿 {val:5.2f}%  目标 {lo}–{hi}%")
    for page in PAGES:
        row = data[page]
        good = row['neon_blobs'] <= MAX_NEON_BLOBS
        ok &= good
        if not good:
            lines.append(f"  ✗ {page:10s} 荧光块 {row['neon_blobs']} 个  (上限 {MAX_NEON_BLOBS})")
        if row['touch_small']:
            ok = False
            samples = ', '.join(f"{x['tag']}({x['w']}x{x['h']}「{x['text']}」)" for x in row['touch_small'][:3])
            lines.append(f"  ✗ {page:10s} {len(row['touch_small'])} 个交互元素 < {MIN_TOUCH}px: {samples}")
        if row['overflow_px']:
            ok = False
            lines.append(f"  ✗ {page:10s} 横向溢出 {row['overflow_px']}px")
        if row.get('axe_contrast') is not None and row['axe_contrast'] > 0:
            ok = False
            lines.append(f"  ✗ {page:10s} axe 对比度违规 {row['axe_contrast']} 处  要求 0")

    # 首页:有没有一个够大的视觉锚点(V4 60px 实测基线)
    home = data['home']
    maxpx = (home.get('title') or {}).get('max', {}).get('px', 0)
    ok_font = maxpx >= HOME_MIN_MAX_FONT
    ok &= ok_font
    lines.append(f"  {'✓' if ok_font else '✗'} home       首屏最大字号 {maxpx}px  要求 ≥{HOME_MIN_MAX_FONT}px")
    cta = home.get('cta')
    ok_cta = bool(cta and cta.get('inView'))
    ok &= ok_cta
    lines.append(f"  {'✓' if ok_cta else '✗'} home       「开始攀岩」{'在' if ok_cta else '不在'} 812 视口内")

    # 徽章:卡片分色(V4 量图标圆标)
    cards = data['badges'].get('cards') or []
    un = [c for c in cards if c['unlocked']]
    lk = [c for c in cards if not c['unlocked']]
    colors = {c['iconBg'] for c in un
              if c.get('iconBg') and c['iconBg'] not in ('rgba(0, 0, 0, 0)', 'transparent')}
    ok_colors = len(colors) >= BADGE_MIN_COLORS
    ok &= ok_colors
    lines.append(f"  {'✓' if ok_colors else '✗'} badges     已解锁卡档位色 {len(colors)} 种  "
                 f"要求 ≥{BADGE_MIN_COLORS}  {sorted(colors)}")
    avg = lambda xs: sum(x['lum'] for x in xs if x['lum'] is not None) / max(1, len(xs))
    gap = abs(avg(un) - avg(lk)) if un and lk else 0.0
    ok_gap = gap >= BADGE_MIN_LUM_GAP
    ok &= ok_gap
    lines.append(f"  {'✓' if ok_gap else '✗'} badges     解锁/未解锁亮度差 {gap:.2f}  要求 ≥{BADGE_MIN_LUM_GAP}")

    if data.get('_overlay'):
        ok = False
        lines.append(f"  ✗ 弹层超出视口: {data['_overlay']}")

    lint_ok, lint_lines = _check_lint_dirs(data, lint_dirs)
    ok &= lint_ok
    lines.extend(lint_lines)
    return ok, lines


def judge_v5(label: str, data: dict, lint_dirs: list[str] | None = None,
             targets: dict | None = None, accent_label: str = '荧光绿',
             blob_limit: int = MAX_NEON_BLOBS) -> tuple[bool, list[str]]:
    """V5 方案 B 验收判据(docs/briefs/V5-redesign.md §2、§3、§5、§6)。

    V6 复用同一套结构,只换三样:目标区间(V6_TARGETS)、主色叫法(强调色)、块上限。
    """
    targets = targets or V5_TARGETS
    lines = []
    ok = True

    # 1. 语义 token 生效(26 个全部非空)
    tok = data.get('_tokens') or {'total': len(V5_SEMANTIC_TOKENS), 'present': 0, 'missing': list(V5_SEMANTIC_TOKENS)}
    missing = tok.get('missing') or []
    ok_tok = len(missing) == 0 and tok.get('present', 0) == len(V5_SEMANTIC_TOKENS)
    ok &= ok_tok
    if ok_tok:
        lines.append(f"  ✓ tokens     V5 语义 token {tok['present']}/{tok['total']} 全部生效")
    else:
        preview = ', '.join(missing[:6]) + ('…' if len(missing) > 6 else '')
        lines.append(f"  ✗ tokens     V5 语义 token 缺失 {len(missing)}/{tok['total']}: {preview}")

    # 2. 荧光绿面积上限(每屏内容区 ≤10%,高光/统计页保留 ≤11%) + 荧光块 ≤2
    for page in PAGES:
        lo, hi = targets[page]
        row = data[page]
        val = row['neon_content_pct']
        good = lo <= val <= hi
        ok &= good
        lines.append(f"  {'✓' if good else '✗'} {page:10s} 内容区{accent_label} {val:5.2f}%  "
                     f"目标 {lo:.1f}–{hi:.0f}%")
        if row['neon_blobs'] > blob_limit:
            ok = False
            lines.append(f"  ✗ {page:10s} {accent_label}块 {row['neon_blobs']} 个  (上限 {blob_limit})")

    # 3. 日常页去装饰(无 Sticker / Tape / TornEdge / Scribble / 手写体)
    decor_bad = []
    for page in DAILY_PAGES:
        d = (data[page].get('decor') or {})
        parts = []
        for k, zh in (('sticker', 'Sticker'), ('tape', 'Tape'), ('torn', 'TornEdge'),
                      ('scribble', 'Scribble'), ('hand', '手写体')):
            cnt = len(d.get(k) or [])
            if cnt > 0:
                parts.append(f'{zh}={cnt}')
        if parts:
            ok = False
            decor_bad.append(f"{page}({', '.join(parts)})")
            lines.append(f"  ✗ {page:10s} 日常页残留装饰: {', '.join(parts)}")
    if not decor_bad:
        lines.append(f"  ✓ decor      8 个日常页均无 Sticker/Tape/TornEdge/Scribble/手写体")

    # 4. 每屏焦点卡 ≤ 1 张(日常页 --surface-paper 大块卡片)
    focus_bad = []
    for page in DAILY_PAGES:
        fc = data[page].get('focus_cards') or {}
        mps = int(fc.get('max_per_screen') or 0)
        if mps > MAX_FOCUS_CARDS_PER_SCREEN:
            ok = False
            focus_bad.append(f"{page}({mps}张/屏,全页{fc.get('total', 0)}张)")
            lines.append(
                f"  ✗ {page:10s} 每屏焦点卡 {mps} 张(首屏 {fc.get('first_screen', 0)} / 全页 {fc.get('total', 0)})  "
                f"上限 ≤{MAX_FOCUS_CARDS_PER_SCREEN}"
            )
    if not focus_bad:
        lines.append(f"  ✓ focus_card 8 个日常页每屏 --surface-paper 焦点卡均 ≤{MAX_FOCUS_CARDS_PER_SCREEN} 张")

    # 5. 首页 V5 规范:「SEND IT.」只出现 1 次 / 无设置齿轮 / 主按钮「开始攀岩」在 812 视口内
    home = data['home']
    hv5 = home.get('home_v5') or {}
    si_cnt = int(hv5.get('send_it_count', -1))
    ok_si = si_cnt == 1
    ok &= ok_si
    lines.append(f"  {'✓' if ok_si else '✗'} home       「SEND IT.」文本出现 {si_cnt} 次  要求 == 1")

    gears = hv5.get('gear_buttons') or []
    ok_gear = len(gears) == 0
    ok &= ok_gear
    if ok_gear:
        lines.append("  ✓ home       无设置齿轮按钮")
    else:
        g_desc = ', '.join(f"{g.get('tag')}[href={g.get('href')},label={g.get('label')}]" for g in gears[:3])
        lines.append(f"  ✗ home       发现 {len(gears)} 个设置齿轮/设置入口: {g_desc}")

    cta = home.get('cta')
    ok_cta = bool(cta and cta.get('inView'))
    ok &= ok_cta
    lines.append(f"  {'✓' if ok_cta else '✗'} home       「开始攀岩」{'在' if ok_cta else '不在'} 812 视口内")

    # 6. 记录页专注模式:进行中 /log 隐藏底栏 nav[aria-label="主导航"],首页与开始态底栏正常显示
    log_nav = (data['log_active'].get('nav') or {})
    ok_imm = not bool(log_nav.get('visible'))
    ok &= ok_imm
    imm_msg = "已隐藏" if ok_imm else '仍可见(nav[aria-label="主导航"] 未隐藏)'
    lines.append(f"  {'✓' if ok_imm else '✗'} log_active 专注模式底栏{imm_msg}")
    home_nav = (data['home'].get('nav') or {})
    if not home_nav.get('visible'):
        ok = False
        lines.append('  ✗ home       底栏 nav[aria-label="主导航"] 异常消失')

    # 7. 全站硬底线:对比度 0 / <44px 0 / 横向溢出 0 / 控制台 0 error & warning / 弹层不越界
    contrast_fails, touch_fails, overflow_fails, console_fails = 0, 0, 0, 0
    for page in PAGES:
        row = data[page]
        axe_n = row.get('axe_contrast')
        if axe_n is not None and axe_n > 0:
            ok = False
            contrast_fails += axe_n
            lines.append(f"  ✗ {page:10s} axe 对比度违规 {axe_n} 处  要求 0")
        if row['touch_small']:
            ok = False
            touch_fails += len(row['touch_small'])
            samples = ', '.join(f"{x['tag']}({x['w']}x{x['h']}「{x['text']}」)" for x in row['touch_small'][:3])
            lines.append(f"  ✗ {page:10s} {len(row['touch_small'])} 个交互元素 < {MIN_TOUCH}px: {samples}")
        if row['overflow_px'] > 0:
            ok = False
            overflow_fails += 1
            lines.append(f"  ✗ {page:10s} 横向溢出 {row['overflow_px']}px  要求 0")
        errs = row.get('console_errors') or []
        warns = row.get('console_warnings') or []
        if errs or warns:
            ok = False
            console_fails += len(errs) + len(warns)
            preview = (errs + warns)[0][:80]
            lines.append(f"  ✗ {page:10s} 控制台 {len(errs)} error / {len(warns)} warning: {preview}")

    if contrast_fails == 0:
        has_axe = any(data[p].get('axe_contrast') is not None for p in PAGES)
        lines.append(f"  {'✓' if has_axe else '!'} contrast   axe 对比度 {'0 违规' if has_axe else '未安装 axe-core 已跳过'}")
    if touch_fails == 0:
        lines.append(f"  ✓ touch      全站 0 个交互元素 < {MIN_TOUCH}px")
    if overflow_fails == 0:
        lines.append("  ✓ overflow   全站 0 横向溢出")
    if console_fails == 0:
        lines.append("  ✓ console    全站 0 error / 0 warning")

    if data.get('_overlay'):
        ok = False
        lines.append(f"  ✗ overlay    弹层超出视口: {data['_overlay']}")

    lint_ok, lint_lines = _check_lint_dirs(data, lint_dirs)
    ok &= lint_ok
    lines.extend(lint_lines)
    return ok, lines


def judge_v6(label: str, data: dict, lint_dirs: list[str] | None = None) -> tuple[bool, list[str]]:
    """V6 验收判据:结构与 V5 相同,主色换成香蕉金 #FFD200,目标区间按 V6 实测重定。"""
    return judge_v5(label, data, lint_dirs=lint_dirs,
                    targets=V6_TARGETS, accent_label='强调色', blob_limit=MAX_NEON_BLOBS)


def judge(label: str, data: dict, profile: str = 'v6',
          lint_dirs: list[str] | None = None) -> tuple[bool, list[str]]:
    if profile == 'v4':
        return judge_v4(label, data, lint_dirs=lint_dirs)
    if profile == 'v6':
        return judge_v6(label, data, lint_dirs=lint_dirs)
    return judge_v5(label, data, lint_dirs=lint_dirs)


def contact_sheet(out: Path, labels: list[str]):
    from PIL import Image, ImageDraw
    pages = [p for p in PAGES]
    present = [p for p in pages if all((out / f'{safe(l)}-{p}.png').exists() for l in labels)]
    if not present:
        return None
    scale = 0.5
    w0, h0 = Image.open(out / f'{safe(labels[0])}-{present[0]}.png').size
    tw, th = int(w0 * scale), int(h0 * scale)
    sheet = Image.new('RGB', (tw * len(labels) + 8 * (len(labels) - 1), (th + 20) * len(present)), (28, 28, 28))
    d = ImageDraw.Draw(sheet)
    for r, page in enumerate(present):
        for c, label in enumerate(labels):
            im = Image.open(out / f'{safe(label)}-{page}.png').resize((tw, th), Image.LANCZOS)
            x = c * (tw + 8)
            y = r * (th + 20) + 20
            sheet.paste(im, (x, y))
            d.text((x + 4, y - 16), f'{page.upper()} · {label}', fill=(200, 255, 0))
    path = out / 'contact-sheet.png'
    sheet.save(path)
    return path


# ---------------------------------------------------------------- 主流程

def main():
    ap = argparse.ArgumentParser(description='视觉回归复验(V5 方案 B / V4 兼容)')
    ap.add_argument('--profile', choices=['v6', 'v5', 'v4'], default='v6',
                    help='验收判据版本: v6(默认,香蕉金 #FFD200) / v5 / v4(兼容基线)')
    ap.add_argument('--ref', action='append', default=[], help='LABEL=REF,可重复')
    ap.add_argument('--target', help='只对这个 label 判分,默认最后一个 --ref')
    ap.add_argument('--lint-dir', action='append', default=[],
                    help='可选,可重复;额外要求指定目录 token-lint 为 0')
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
            lint = token_lint_stats(repo, work)
            accent, blob_min = (ACCENT_V6, BLOB_BBOX_PCT_V6) if args.profile == 'v6' \
                else (NEON, BLOB_BBOX_PCT)
            data = measure(f'http://127.0.0.1:{port}', axe_src, out, safe(label),
                           accent=accent, blob_min=blob_min)
            data['_css'] = counts
            data['_token_lint'] = lint
            data['_ref'] = ref
            all_data[label] = data
    finally:
        for proc in previews:
            try:
                os.killpg(os.getpgid(proc.pid), 15)
            except Exception:
                proc.kill()

    labels = [l for l, _ in parsed]

    # 汇总表(单列数据宽 44 字符,中文双宽对齐)
    print()
    print("页面      " + "  ".join(f"{l:>44}" for l in labels))
    print("          " + "  ".join("整屏% 内容% 块 最大% 对比 <44 焦点 装饰 报错" for _ in labels))
    for page in PAGES:
        cells = []
        for l in labels:
            r = all_data[l][page]
            axe_v = r['axe_contrast'] if r['axe_contrast'] is not None else -1
            fc_v = (r.get('focus_cards') or {}).get('max_per_screen', 0)
            dc_v = (r.get('decor') or {}).get('total_forbidden', 0)
            ce_v = len(r.get('console_errors') or []) + len(r.get('console_warnings') or [])
            cells.append(
                f"{r['neon_pct']:5.2f} {r['neon_content_pct']:5.2f} {r['neon_blobs']:2d} "
                f"{r['neon_largest']:5.1f} {axe_v:4d} {len(r['touch_small']):3d} "
                f"{fc_v:4d} {dc_v:4d} {ce_v:4d}"
            )
        print(f'{page:<10}' + "  ".join(cells))

    print('\n日常页 vs 高光页装饰差异(DOM 实测)')
    for l in labels:
        ds = all_data[l].get('_decor_summary') or {}
        d_day = ds.get('daily') or {}
        d_hi = ds.get('highlight') or {}
        print(
            f"  {l:10s} 日常页(8页): 禁用装饰={d_day.get('total_forbidden', 0)}"
            f" [Sticker={d_day.get('sticker', 0)} Tape={d_day.get('tape', 0)}"
            f" Torn={d_day.get('torn', 0)} Scribble={d_day.get('scribble', 0)} 手写={d_day.get('hand', 0)}]"
            f" 旋转元素={d_day.get('rotated', 0)}"
            f" | 高光页(report): 装饰={d_hi.get('total_forbidden', 0)} 旋转元素={d_hi.get('rotated', 0)}"
        )

    print('\n源码装饰密度与 token-lint 违规统计(src/**/*.css)')
    for l in labels:
        c = all_data[l]['_css']
        lint = all_data[l].get('_token_lint') or {}
        css_str = '  '.join(f'{k}={c[k]}' for k in CSS_PATTERNS)
        if lint.get('available'):
            br = lint.get('by_rule') or {}
            dirs_str = ' '.join(f'{k}={v}' for k, v in (lint.get('by_top_dir') or {}).items())
            print(f"  {l:10s} {css_str}")
            print(
                f"             token-lint={lint['total']} (files={lint['files']}; "
                f"legacy={br.get('no-legacy-token', 0)}, raw={br.get('no-raw-color', 0)}, "
                f"zcool={br.get('no-zcool-bold', 0)}) | {dirs_str}"
            )
        else:
            print(f"  {l:10s} {css_str}  token-lint=N/A")

    ok, lines = judge(target, all_data[target], profile=args.profile, lint_dirs=args.lint_dir)
    print(f"\n判据({target}, profile={args.profile}):{'PASS' if ok else 'FAIL'}")
    print('\n'.join(lines) if lines else '  全部达标')
    if all_data[target].get('_overlay'):
        print(f"  弹层问题: {all_data[target]['_overlay']}")

    sheet = contact_sheet(out, labels)
    summary = {
        'profile': args.profile,
        'refs': {l: all_data[l]['_ref'] for l in labels},
        'target': target,
        'pass': ok,
        'judge_lines': lines,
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
