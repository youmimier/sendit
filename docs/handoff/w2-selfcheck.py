#!/usr/bin/env python3
"""W2 自检脚本(记录流 + 历史 + 场次详情)。

用法:先起开发服务器,再跑本脚本:
  node node_modules/vite/bin/vite.js --port 5102 --strictPort --bypass-lock --host 127.0.0.1
  python3 docs/handoff/w2-selfcheck.py [http://127.0.0.1:5102]

全部断言通过退出码 0,否则 1 并打印失败项。
只用 Playwright 断言(点击次数、落库字段、元素尺寸、横向溢出、控制台),不截图。
"""
import re, sys, time, json
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:5102'
fails = []


def check(name, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  <- {detail}' if detail else ''))
    if not cond:
        fails.append(name)


STORE = """() => {
  const st = window.__store.getState();
  const act = st.sessions.find(s => !s.endedAt) || null;
  return {
    n: st.sessions.length, activeId: st.activeSessionId, lastGrade: st.lastGrade,
    active: act ? {id: act.id, climbs: act.climbs.map(c => ({g: c.grade, a: c.attempts, r: c.result}))} : null,
    first: st.sessions[0] ? {id: st.sessions[0].id, gym: st.sessions[0].gym, ended: !!st.sessions[0].endedAt} : null,
  };
}"""

OVERFLOW = """() => {
  const vw = document.documentElement.clientWidth;
  const wide = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || (r.right <= vw + 0.5 && r.left >= -0.5)) continue;
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed' || cs.overflowX !== 'visible') continue;
    let p = el.parentElement, inScroller = false;
    while (p && p !== document.body) {
      const ps = getComputedStyle(p);
      if ((ps.overflowX === 'auto' || ps.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) { inScroller = true; break; }
      p = p.parentElement;
    }
    if (!inScroller) wide.push({cls: (el.className || '').toString().slice(0, 30), l: +r.left.toFixed(0), r: +r.right.toFixed(0)});
  }
  return {docOver: document.documentElement.scrollWidth - vw, wide: wide.slice(0, 5)};
}"""

TAP = """() => {
  const out = [];
  for (const el of document.querySelectorAll('a[href], button, [role=button], input, [tabindex]:not([tabindex="-1"])')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.1) continue;
    if (r.width < 44 || r.height < 44) out.push({t: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 20), w: +r.width.toFixed(0), h: +r.height.toFixed(0)});
  }
  return out;
}"""

FX_SAMPLER = """() => {
  window.__probe = {frames: 0, bad: 0};
  const sel = '[class*="slam"], [class*="burst"], [class*="miss"]';
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  const t0 = performance.now();
  const tick = () => {
    const el = document.querySelector(sel);
    if (el) {
      const r = el.getBoundingClientRect();
      if (parseFloat(getComputedStyle(el).opacity) > 0.02) {
        window.__probe.frames++;
        if (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5) window.__probe.bad++;
      }
    }
    if (performance.now() - t0 < 1300) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}"""


def grade(pg, n):
    pg.locator('button').filter(has_text=re.compile(rf'^V{n}$')).first.click()


def result(pg, txt):
    pg.get_by_role('button', name=re.compile(txt)).first.click()


def submit(pg):
    pg.locator('button[aria-label^="记上去"]').click()


def run(w, h):
    tag = f'{w}x{h}'
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2).new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'{m.type.upper()}: {m.text}') if m.type in ('error', 'warning') else None)

        pg.goto(BASE + '/log', wait_until='load')
        pg.evaluate("window.__store.getState().clearAll()")
        pg.reload(wait_until='load'); pg.wait_for_timeout(400)

        # ---- 开始页:触控目标 + 空数据布局
        check(f'{tag} 开始页所有可点元素 ≥44px', pg.evaluate(TAP) == [], json.dumps(pg.evaluate(TAP), ensure_ascii=False))
        o = pg.evaluate(OVERFLOW)
        check(f'{tag} 开始页无横向溢出', o['docOver'] == 0 and not o['wide'])

        # ---- 开始 + 主路径
        pg.get_by_role('button', name=re.compile('开始攀岩')).click(); pg.wait_for_timeout(350)
        check(f'{tag} 开始攀岩后进入进行中', pg.evaluate(STORE)['active'] is not None)

        # 反馈动效全程不越视口(三种结果)
        for g, res in [(6, '完攀'), (6, 'FLASH'), (3, '未完成')]:
            grade(pg, g); result(pg, res); pg.evaluate(FX_SAMPLER); submit(pg)
            pg.wait_for_timeout(1450)
            r = pg.evaluate('window.__probe')
            check(f'{tag} {res} 反馈动效全程不越视口', r['bad'] == 0 and r['frames'] > 10, json.dumps(r))
        st = pg.evaluate(STORE)
        cs = st['active']['climbs']
        check(f'{tag} 不变量:完攀 attempts≥2', cs[0]['r'] == 'send' and cs[0]['a'] >= 2, json.dumps(cs[0]))
        check(f'{tag} 不变量:FLASH attempts==1', cs[1]['r'] == 'flash' and cs[1]['a'] == 1, json.dumps(cs[1]))

        # ---- 3 击记录
        n0 = len(pg.evaluate(STORE)['active']['climbs'])
        t0 = time.time()
        grade(pg, 5); result(pg, '完攀'); submit(pg); pg.wait_for_timeout(400)
        check(f'{tag} 3 击记下一条(难度→结果→记上去)', len(pg.evaluate(STORE)['active']['climbs']) == n0 + 1, f'{time.time()-t0:.2f}s')

        # ---- 难度沿用 lastGrade
        check(f'{tag} lastGrade 跟随上一条', pg.evaluate(STORE)['lastGrade'] == 5)

        # ---- 刷新持久化
        before = pg.evaluate(STORE)
        pg.reload(wait_until='load'); pg.wait_for_timeout(700)
        after = pg.evaluate(STORE)
        check(f'{tag} 刷新后进行中 Session 保留', after['active'] is not None and after['activeId'] == before['activeId'])
        check(f'{tag} 刷新后线路不丢', len(after['active']['climbs']) == len(before['active']['climbs']))

        # ---- 连续 10 条 ≤30 击
        clicks = 0
        base_n = len(after['active']['climbs'])
        for i in range(10):
            grade(pg, i % 13); clicks += 1
            result(pg, '完攀' if i % 2 else 'FLASH'); clicks += 1
            submit(pg); clicks += 1
            pg.wait_for_timeout(50)
        pg.wait_for_timeout(400)
        check(f'{tag} 连续 10 条共 {clicks} 击(≤30)', clicks <= 30 and len(pg.evaluate(STORE)['active']['climbs']) == base_n + 10)

        # ---- 撤销 + 5 秒自动消失
        n1 = len(pg.evaluate(STORE)['active']['climbs'])
        grade(pg, 4); result(pg, '完攀'); submit(pg); pg.wait_for_timeout(250)
        pg.get_by_role('button', name='撤销').click(); pg.wait_for_timeout(250)
        check(f'{tag} 撤销 5 秒内生效', len(pg.evaluate(STORE)['active']['climbs']) == n1)
        grade(pg, 4); result(pg, '完攀'); submit(pg); pg.wait_for_timeout(5300)
        check(f'{tag} 撤销条 5 秒后消失且不误删',
              pg.get_by_role('button', name='撤销').count() == 0 and len(pg.evaluate(STORE)['active']['climbs']) == n1 + 1)

        # ---- 长按复制
        n2 = len(pg.evaluate(STORE)['active']['climbs'])
        box = pg.locator('button[aria-label^="记上去"]').bounding_box()
        pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        pg.mouse.down(); pg.wait_for_timeout(700); pg.mouse.up(); pg.wait_for_timeout(400)
        check(f'{tag} 长按「记上去」复制上一条', len(pg.evaluate(STORE)['active']['climbs']) == n2 + 1)

        # ---- 编辑 / 删除线路
        pg.locator('[role=button][aria-label*="点击编辑"]').first.click(); pg.wait_for_timeout(350)
        dlg = pg.get_by_role('dialog')
        dlg.locator('button').filter(has_text=re.compile(r'^V12$')).first.click()
        dlg.get_by_role('button', name='保存').first.click(); pg.wait_for_timeout(400)
        check(f'{tag} 编辑线路落库(V12)', pg.evaluate(STORE)['active']['climbs'][-1]['g'] == 12)
        n3 = len(pg.evaluate(STORE)['active']['climbs'])
        pg.locator('[role=button][aria-label*="点击编辑"]').first.click(); pg.wait_for_timeout(300)
        pg.get_by_role('dialog').get_by_role('button', name='删除').first.click(); pg.wait_for_timeout(300)
        check(f'{tag} 删除线路需二次确认', pg.get_by_role('alertdialog').count() == 1)
        pg.get_by_role('alertdialog').get_by_role('button', name='删除').click(); pg.wait_for_timeout(400)
        check(f'{tag} 确认后线路被删', len(pg.evaluate(STORE)['active']['climbs']) == n3 - 1)

        # ---- 进行中页面:无溢出 + 录入面板不被导航遮挡
        pg.reload(wait_until='load'); pg.wait_for_timeout(700)
        o = pg.evaluate(OVERFLOW)
        check(f'{tag} 进行中页面无横向溢出', o['docOver'] == 0 and not o['wide'], json.dumps(o, ensure_ascii=False))
        hit = pg.evaluate("""() => {
          const btn = document.querySelector('button[aria-label^="记上去"]');
          const r = btn.getBoundingClientRect();
          const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return {ok: !!el && (el === btn || btn.contains(el)), bottom: r.bottom};
        }""")
        check(f'{tag} 「记上去」在可点位置(不被底部导航遮挡)', hit['ok'] and hit['bottom'] <= h, json.dumps(hit))

        # ---- 收工小结
        pg.get_by_role('button', name='结束').first.click(); pg.wait_for_timeout(500)
        dlg = pg.get_by_role('dialog')
        txt = dlg.inner_text() if dlg.count() else ''
        check(f'{tag} 收工小结统计 / 徽章 / 三个出口',
              '收工小结' in txt and '本次徽章' in txt and
              all(dlg.get_by_role('button', name=re.compile(n)).count() > 0 for n in ('继续爬', '去看战绩', '结束并回首页')),
              txt[:30].replace('\n', ' '))
        pg.get_by_role('dialog').get_by_role('button', name='去看战绩').click(); pg.wait_for_timeout(700)
        st = pg.evaluate(STORE)
        check(f'{tag} 「去看战绩」结束会话并跳详情', st['active'] is None and f"/session/{st['first']['id']}" in pg.url)

        # ---- 历史页:演示数据筛选 + 130 场
        pg.goto(BASE + '/history', wait_until='load'); pg.wait_for_timeout(600)
        pg.evaluate("window.__store.getState().loadDemo()")
        pg.reload(wait_until='load'); pg.wait_for_timeout(900)
        total = pg.evaluate("window.__store.getState().sessions.length")
        got = {}
        for label in ('本月', '含 FLASH', '含 V4+', '全部'):
            pg.get_by_role('button', name=label).first.click(); pg.wait_for_timeout(350)
            got[label] = pg.locator('a[href^="/session/"]').count()
        check(f'{tag} 历史筛选可用', got['全部'] == total and got['本月'] <= total and got['含 V4+'] <= total, json.dumps(got))
        o = pg.evaluate(OVERFLOW)
        check(f'{tag} 历史页无横向溢出', o['docOver'] == 0 and not o['wide'])

        pg.evaluate("""() => {
          const st = window.__store.getState();
          st.clearAll();
          for (let i = 0; i < 130; i++) {
            const d = new Date(2026, 0, 1 + (i % 340));
            const id = window.__store.getState().createPastSession(d.toISOString().slice(0, 10), '超长岩馆名字测试 ' + i);
            for (let j = 0; j < 1 + (i % 5); j++)
              window.__store.getState().addClimb(id, {grade: j % 13, attempts: j % 3 === 0 ? 1 : 2, result: j % 3 === 0 ? 'flash' : 'send'});
            window.__store.getState().endSession(id);
          }
        }""")
        t1 = time.time()
        pg.reload(wait_until='load'); pg.wait_for_timeout(900)
        load = time.time() - t1
        cards = pg.locator('a[href^="/session/"]').count()
        fps = pg.evaluate("""async () => {
          let f = 0; const t0 = performance.now();
          await new Promise(res => { const t = () => { window.scrollBy(0, 90); f++; if (performance.now() - t0 < 1200) requestAnimationFrame(t); else res(); }; requestAnimationFrame(t); });
          return Math.round(f / ((performance.now() - t0) / 1000));
        }""")
        o = pg.evaluate(OVERFLOW)
        check(f'{tag} 130 场全部渲染且不卡', cards == 130 and fps >= 40 and o['docOver'] == 0, f'cards={cards} {fps}fps load={load:.2f}s')

        # ---- 场次详情:极端数据 + 编辑 + 删除
        sid = pg.evaluate("window.__store.getState().sessions[0].id")
        pg.goto(f'{BASE}/session/{sid}', wait_until='load'); pg.wait_for_timeout(600)
        o = pg.evaluate(OVERFLOW)
        check(f'{tag} 详情页无横向溢出', o['docOver'] == 0 and not o['wide'])
        pg.get_by_role('button', name=re.compile('编辑日期')).first.click(); pg.wait_for_timeout(350)
        d = pg.get_by_role('dialog')
        d.locator('input').nth(1).fill('新岩馆名')
        d.get_by_role('button', name='保存').click(); pg.wait_for_timeout(450)
        check(f'{tag} 详情页编辑岩馆落库',
              pg.evaluate("window.__store.getState().sessions.find(s => s.id === '%s').gym" % sid) == '新岩馆名')
        n4 = pg.evaluate('window.__store.getState().sessions.length')
        pg.get_by_role('button', name=re.compile('删除这次攀岩')).first.click(); pg.wait_for_timeout(350)
        check(f'{tag} 删除整场需二次确认', pg.get_by_role('alertdialog').count() == 1)
        pg.get_by_role('alertdialog').get_by_role('button', name='删除').click(); pg.wait_for_timeout(800)
        check(f'{tag} 确认后整场被删并回历史',
              pg.evaluate('window.__store.getState().sessions.length') == n4 - 1 and '/history' in pg.url)

        check(f'{tag} 控制台无 error / warning', errs == [], json.dumps(errs[:3], ensure_ascii=False))
        b.close()


run(375, 812)
run(390, 844)
print('\nRESULT', 'PASS' if not fails else f'FAIL {fails}')
sys.exit(0 if not fails else 1)
