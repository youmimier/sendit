#!/usr/bin/env python3
"""岩馆名归一验收脚本(R4)。用法:
  python3 docs/tools/gym-accept.py [BASE_URL]
默认打线上 https://youmimier.github.io/sendit;也可指向 vite preview。
断言:岩时+岩时攀岩馆合并成一行、A店/B店不合并、chips 去重、控制台干净。
注意:它在修复前的版本上会 FAIL —— 这是有意的,用来证明脚本能失败。
"""
import sys
import time
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "https://youmimier.github.io/sendit"
DAY = 86400000; now = int(time.time()*1000)
def sess(i, gym, n):
    return {"id":f"s{i}","date":"2026-12-0%d"%(i%9+1),"startedAt":now-i*DAY,"endedAt":now-i*DAY+3600000,"gym":gym,
            "climbs":[{"id":f"c{i}_{k}","sessionId":f"s{i}","grade":3,"result":"send","attempts":1,
                       "createdAt":now-i*DAY+k*1000,"feel":"soft"} for k in range(n)]}
state={"state":{"sessions":[sess(1,"岩时",3),sess(2,"岩时攀岩馆",2),sess(3,"岩时 A 店",2),sess(4,"岩时 B 店",2)],
  "routeSets":[],"routes":[],"videos":[],"activeSessionId":None,"lastGrade":3},"version":0}
fails=[]
def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ")+name+(f"  <- {detail}" if detail else ""))
    if not cond: fails.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":375,"height":812}); pg=ctx.new_page()
    errs=[]
    pg.on("console", lambda m: errs.append(f"[{m.type}] {m.text[:80]}") if m.type in ("error","warning") else None)
    pg.on("pageerror", lambda e: errs.append(str(e)[:80]))
    pg.goto(BASE+"/", wait_until="networkidle")
    pg.evaluate("(s)=>localStorage.setItem('sendit.v1',JSON.stringify(s))", state)
    pg.goto(BASE+"/insights", wait_until="networkidle"); pg.wait_for_timeout(1500)
    rows=[l.strip() for l in pg.locator("body").inner_text().split("\n") if "岩时" in l]
    check("岩馆卡只有 3 行(岩时 / A 店 / B 店)", len(rows)==3, f"实际 {len(rows)} 行: {rows}")
    check("「岩时」与「岩时攀岩馆」已合并", sum(1 for r in rows if r=="岩时")==1 and not any("攀岩馆" in r for r in rows), str(rows))
    check("「岩时 A 店」「岩时 B 店」未被错合并", any("A 店" in r for r in rows) and any("B 店" in r for r in rows), str(rows))
    # chips
    pg.goto(BASE+"/log", wait_until="networkidle"); pg.wait_for_timeout(900)
    chips=pg.evaluate("""()=>[...document.querySelectorAll('[aria-label="最近去过的岩馆"] button')].map(b=>b.textContent.trim())""")
    check("记录页 chips 里「岩时」只出现一次", sum(1 for c in chips if c=="岩时")==1, str(chips))
    check("chips 里没有「岩时攀岩馆」", not any("攀岩馆" in c for c in chips), str(chips))
    real=[e for e in errs if "status of 404" not in e]
    check("控制台 0 error/warning(排除已知子路径 404 回退)", len(real)==0, str(real[:3]))
    b.close()
print("RESULT", "PASS" if not fails else "FAIL")
sys.exit(0 if not fails else 1)
