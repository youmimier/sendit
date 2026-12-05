import { describe, expect, it } from 'vitest';
import type { Climb, Route, RouteSet, Session } from '@/types';
import {
  activeMonths,
  availableRoutes,
  checkRouteSet,
  daysBetween,
  effectiveTeardown,
  isOnWall,
  isValidDateStr,
  monthGrid,
  monthMarks,
  overlapFix,
  routeProgress,
  setProgress,
  suspectField,
  wallKey,
  wallStatus,
} from './logic';

const climb = (over: Partial<Climb> = {}): Climb => ({
  id: 'c1', sessionId: 's1', grade: 3, attempts: 2, result: 'send', createdAt: 0, ...over,
});

const session = (over: Partial<Session> = {}): Session => ({
  id: 's1', date: '2025-03-01', startedAt: 1000, endedAt: 61000, climbs: [], ...over,
});

const route = (over: Partial<Route> = {}): Route => ({
  id: 'r1', routeSetId: 'rs1', label: '红 1 号', grade: 3, ...over,
});

const set = (over: Partial<RouteSet> = {}): RouteSet => ({
  id: 'rs1', gym: '岩时', wall: 'A 面', setDate: '2025-03-01', ...over,
});

describe('日期校验', () => {
  it('只认真实存在的 YYYY-MM-DD', () => {
    expect(isValidDateStr('2025-03-01')).toBe(true);
    expect(isValidDateStr('2024-02-29')).toBe(true);
    expect(isValidDateStr('2025-02-29')).toBe(false);
    expect(isValidDateStr('2025-13-01')).toBe(false);
    expect(isValidDateStr('2025-3-1')).toBe(false);
    expect(isValidDateStr(undefined)).toBe(false);
  });

  it('相差天数跨月跨年都对', () => {
    expect(daysBetween('2025-03-01', '2025-03-01')).toBe(0);
    expect(daysBetween('2025-03-01', '2025-03-31')).toBe(30);
    expect(daysBetween('2024-12-31', '2025-01-01')).toBe(1);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2); // 闰年
  });
});

describe('批次校验:写入拒绝,读取纠正', () => {
  it('拆线早于上墙 → 写入时报错', () => {
    const r = checkRouteSet({ gym: '岩时', setDate: '2025-03-10', teardownDate: '2025-03-09' });
    expect(r.ok).toBe(false);
    expect(r.error).toContain('拆线日期不能早于上墙日期');
  });

  it('同一天上墙当天拆 → 合法', () => {
    expect(checkRouteSet({ gym: '岩时', setDate: '2025-03-10', teardownDate: '2025-03-10' }).ok).toBe(true);
  });

  it('没写岩馆 / 日期写坏 → 报错', () => {
    expect(checkRouteSet({ gym: '  ', setDate: '2025-03-10' }).ok).toBe(false);
    expect(checkRouteSet({ gym: '岩时', setDate: '2025-02-30' }).ok).toBe(false);
    expect(checkRouteSet({ gym: '岩时', setDate: '2025-03-10', teardownDate: '三月' }).ok).toBe(false);
  });

  it('读取时把「拆线早于上墙」收成 0 天并标记 suspect', () => {
    const eff = effectiveTeardown({ setDate: '2025-03-10', teardownDate: '2025-03-09' });
    expect(eff.date).toBe('2025-03-10');
    expect(eff.suspect).toBe(true);
    expect(eff.note).toContain('拆线日期早于上墙日期');
  });

  it('读取时把写坏的拆线日当成「还在墙上」', () => {
    const eff = effectiveTeardown({ setDate: '2025-03-10', teardownDate: '2025-03-xx' });
    expect(eff.date).toBeUndefined();
    expect(eff.suspect).toBe(true);
  });

  it('正常数据不标记', () => {
    expect(effectiveTeardown({ setDate: '2025-03-10', teardownDate: '2025-04-10' })).toEqual({ date: '2025-04-10', suspect: false });
    expect(effectiveTeardown({ setDate: '2025-03-10' })).toEqual({ date: undefined, suspect: false });
  });
});

describe('线路进度', () => {
  it('空数据不炸', () => {
    expect(routeProgress([], [])).toEqual([]);
    expect(setProgress({ id: 'rs1' }, [], [])).toEqual({ total: 0, sent: 0, flashed: 0, touched: 0, attempts: 0 });
  });

  it('没爬过的线路也在结果里,times=0 / best=null', () => {
    expect(routeProgress([], [route()])).toEqual([
      {
        routeId: 'r1', label: '红 1 号', grade: 3, holdColor: undefined,
        times: 0, attempts: 0, best: null, bestDate: null, lastDate: null, lastSessionId: null,
      },
    ]);
  });

  it('同一线路爬多次取最好成绩,记录第一次达成的日期', () => {
    const sessions = [
      session({ id: 's1', date: '2025-03-01', climbs: [climb({ id: 'c1', routeId: 'r1', result: 'project', attempts: 5 })] }),
      session({ id: 's2', date: '2025-03-05', climbs: [climb({ id: 'c2', routeId: 'r1', result: 'send', attempts: 2 })] }),
      session({ id: 's3', date: '2025-03-09', climbs: [climb({ id: 'c3', routeId: 'r1', result: 'send', attempts: 2 })] }),
    ];
    const p = routeProgress(sessions, [route()])[0];
    expect(p.times).toBe(3);
    expect(p.attempts).toBe(9);
    expect(p.best).toBe('send');
    expect(p.bestDate).toBe('2025-03-05');
    expect(p.lastDate).toBe('2025-03-09');
    expect(p.lastSessionId).toBe('s3');
  });

  it('flash 压过 send,哪怕 flash 更早', () => {
    const sessions = [
      session({ id: 's1', date: '2025-03-01', climbs: [climb({ id: 'c1', routeId: 'r1', result: 'flash', attempts: 1 })] }),
      session({ id: 's2', date: '2025-03-05', climbs: [climb({ id: 'c2', routeId: 'r1', result: 'send', attempts: 3 })] }),
    ];
    const p = routeProgress(sessions, [route()])[0];
    expect(p.best).toBe('flash');
    expect(p.bestDate).toBe('2025-03-01');
  });

  it('没挂线路的攀爬不参与计算', () => {
    const sessions = [session({ climbs: [climb({ id: 'c1', routeId: undefined })] })];
    expect(routeProgress(sessions, [route()])[0].times).toBe(0);
  });

  it('批次进度:0 条线路 / 部分完攀', () => {
    const routes = [
      route({ id: 'r1' }), route({ id: 'r2', label: '蓝 2 号' }), route({ id: 'r3', label: '黄 3 号' }),
      route({ id: 'rx', routeSetId: 'rs2', label: '别的批次' }),
    ];
    expect(setProgress({ id: 'rs2' }, routes, [])).toMatchObject({ total: 1, sent: 0, flashed: 0, touched: 0 });
    const sessions = [
      session({
        climbs: [
          climb({ id: 'c1', routeId: 'r1', result: 'flash', attempts: 1 }),
          climb({ id: 'c2', routeId: 'r2', result: 'send', attempts: 4 }),
          climb({ id: 'c3', routeId: 'r3', result: 'project', attempts: 3 }),
        ],
      }),
    ];
    expect(setProgress({ id: 'rs1' }, routes, sessions)).toEqual({
      total: 3, sent: 2, flashed: 1, touched: 3, attempts: 8,
    });
  });
});

describe('墙的状态', () => {
  it('空数据', () => {
    expect(wallStatus([], '2025-03-10')).toEqual([]);
    expect(availableRoutes([], [], '2025-03-10')).toEqual([]);
  });

  it('按「岩馆 + 墙」分组,墙上最新的那批是 current', () => {
    const sets = [
      set({ id: 'a', setDate: '2025-02-01', teardownDate: '2025-03-01' }),
      set({ id: 'b', setDate: '2025-03-01' }),
      set({ id: 'c', gym: '别的馆', wall: undefined, setDate: '2025-01-01' }),
    ];
    const groups = wallStatus(sets, '2025-03-10');
    expect(groups).toHaveLength(2);
    const mine = groups.find((g) => g.gym === '岩时')!;
    expect(mine.current?.set.id).toBe('b');
    expect(mine.current?.daysOnWall).toBe(9);
    expect(mine.batches.map((b) => b.set.id)).toEqual(['b', 'a']);
    expect(mine.onWall.map((b) => b.set.id)).toEqual(['b']);
  });

  it('拆线当天仍算在墙上,第二天就不算', () => {
    const rs = set({ teardownDate: '2025-03-10' });
    expect(isOnWall(rs, '2025-03-09')).toBe(true);
    expect(isOnWall(rs, '2025-03-10')).toBe(true);
    expect(isOnWall(rs, '2025-03-11')).toBe(false);
  });

  it('wall 为空的批次也能分组,key 用空墙名', () => {
    const groups = wallStatus([set({ wall: undefined })], '2025-03-10');
    expect(groups).toHaveLength(1);
    expect(groups[0].wall).toBeNull();
    expect(groups[0].key).toBe(wallKey('岩时', undefined));
  });

  it('未来批次不算在墙上', () => {
    const g = wallStatus([set({ setDate: '2025-04-01' })], '2025-03-10')[0];
    expect(g.current).toBeNull();
    expect(g.batches[0].future).toBe(true);
    expect(g.batches[0].daysOnWall).toBe(0);
  });

  it('拆线日早于上墙日:不进在墙上,标记 suspect,日历上收成同一天', () => {
    const rs = set({ setDate: '2025-03-10', teardownDate: '2025-03-02' });
    const g = wallStatus([rs], '2025-03-20')[0];
    expect(g.current).toBeNull();
    expect(g.batches[0].suspect).toBe(true);
    const day = monthMarks('2025-03', [rs], []).find((d) => d.date === '2025-03-10')!;
    expect(day.sets).toHaveLength(1);
    expect(day.teardowns).toHaveLength(1);
    expect(monthMarks('2025-03', [rs], [])[1].teardowns).toHaveLength(0); // 3-02 不再单独出现
  });

  it('距预计拆线:没填为 null,填了给天数(可为负 = 已过期没标)', () => {
    const g = wallStatus([set({ setDate: '2025-03-01', teardownDate: '2025-03-20' })], '2025-03-10')[0];
    expect(g.current?.daysLeft).toBe(10);
    const g2 = wallStatus([set({ setDate: '2025-03-01' })], '2025-03-10')[0];
    expect(g2.current?.daysLeft).toBeNull();
  });

  it('墙上还没拆的批次叠了两个时,current 取最新,all 都列出来', () => {
    const sets = [set({ id: 'old', setDate: '2025-01-01' }), set({ id: 'new', setDate: '2025-03-01' })];
    const g = wallStatus(sets, '2025-03-10')[0];
    expect(g.onWall.map((b) => b.set.id)).toEqual(['new', 'old']);
    expect(g.current?.set.id).toBe('new');
  });

  it('忘了标拆线:给出把旧批次标成已拆的方案(拆线日 = 新一批上墙前一天)', () => {
    const sets = [
      set({ id: 'old', setDate: '2025-01-01' }),
      set({ id: 'mid', setDate: '2025-02-01' }),
      set({ id: 'new', setDate: '2025-03-01' }),
    ];
    const g = wallStatus(sets, '2025-03-10')[0];
    const fix = overlapFix(g)!;
    expect(fix.map((f) => f.set.id)).toEqual(['mid', 'old']);
    expect(fix.every((f) => f.teardownDate === '2025-02-28')).toBe(true);
    // 修完之后只剩一批在墙上,且改动都过 checkRouteSet
    for (const f of fix) {
      expect(checkRouteSet({ gym: g.gym, setDate: f.set.setDate, teardownDate: f.teardownDate }).ok).toBe(true);
    }
    const after = sets.map((x) => (x.id === 'new' ? x : { ...x, teardownDate: '2025-02-28' }));
    expect(wallStatus(after, '2025-03-10')[0].onWall).toHaveLength(1);
  });

  it('同一批同一天上墙重叠时,拆线日不会被推到上墙日之前', () => {
    const sets = [set({ id: 'a', setDate: '2025-03-01' }), set({ id: 'b', setDate: '2025-03-01' })];
    const fix = overlapFix(wallStatus(sets, '2025-03-05')[0])!;
    expect(fix[0].teardownDate).toBe('2025-03-01');
    expect(checkRouteSet({ gym: '岩时', setDate: '2025-03-01', teardownDate: '2025-03-01' }).ok).toBe(true);
  });

  it('只有一批在墙上 / 空墙 时不报重叠', () => {
    expect(overlapFix(wallStatus([set()], '2025-03-10')[0])).toBeNull();
    const gone = wallStatus([set({ setDate: '2025-01-01', teardownDate: '2025-02-01' })], '2025-03-10')[0];
    expect(overlapFix(gone)).toBeNull();
  });

  it('suspectField 指到该改的那个字段', () => {
    expect(suspectField({ setDate: '2025-03-10', teardownDate: '2025-03-09' })).toBe('teardownDate');
    expect(suspectField({ setDate: '2025-03-10', teardownDate: '2025-03-xx' })).toBe('teardownDate');
    expect(suspectField({ setDate: '2025-13-10' })).toBe('setDate');
    expect(suspectField({ setDate: '2025-03-10', teardownDate: '2025-04-01' })).toBeNull();
    expect(suspectField({ setDate: '2025-03-10' })).toBeNull();
  });

  it('availableRoutes 只给还在墙上的线路,按难度降序', () => {
    const sets = [set({ id: 'on', setDate: '2025-03-01' }), set({ id: 'off', wall: 'B 面', setDate: '2025-01-01', teardownDate: '2025-02-01' })];
    const routes = [
      route({ id: 'r1', routeSetId: 'on', grade: 3 }),
      route({ id: 'r2', routeSetId: 'on', grade: 6, label: '黑 9 号' }),
      route({ id: 'r3', routeSetId: 'off', grade: 5 }),
    ];
    const list = availableRoutes(sets, routes, '2025-03-10');
    expect(list.map((x) => x.route.id)).toEqual(['r2', 'r1']);
    expect(list[0].set.id).toBe('on');
  });
});

describe('日历', () => {
  it('空数据:整月都在,没有标记', () => {
    const days = monthMarks('2025-03', [], []);
    expect(days).toHaveLength(31);
    expect(days.every((d) => d.sets.length === 0 && d.climbs === 0)).toBe(true);
  });

  it('把上墙 / 拆线 / 攀岩标到正确的日子', () => {
    const sets = [
      set({ id: 'a', setDate: '2025-03-05', teardownDate: '2025-03-20' }),
      set({ id: 'b', gym: '别的馆', setDate: '2025-02-28' }),
    ];
    const sessions = [
      session({ id: 's1', date: '2025-03-05', climbs: [climb(), climb({ id: 'c2' })] }),
      session({ id: 's2', date: '2025-02-28', climbs: [climb()] }),
      session({ id: 's3', date: '2025-03-05', climbs: [] }),
    ];
    const days = monthMarks('2025-03', sets, sessions);
    const d5 = days.find((d) => d.date === '2025-03-05')!;
    expect(d5.sets.map((s) => s.id)).toEqual(['a']);
    expect(d5.sessionIds).toEqual(['s1', 's3']);
    expect(d5.climbs).toBe(2);
    const d20 = days.find((d) => d.date === '2025-03-20')!;
    expect(d20.teardowns.map((s) => s.id)).toEqual(['a']);
    // 2 月的换线不出现在 3 月
    expect(days.flatMap((d) => d.sets).map((s) => s.id)).toEqual(['a']);
  });

  it('跨年:12 月的月视图不会被 1 月的记录带跑', () => {
    const sets = [set({ setDate: '2024-12-31' }), set({ id: 'rs2', setDate: '2025-01-02' })];
    const sessions = [session({ date: '2024-12-31' }), session({ id: 's2', date: '2025-01-02' })];
    const dec = monthMarks('2024-12', sets, sessions);
    const jan = monthMarks('2025-01', sets, sessions);
    expect(dec).toHaveLength(31);
    expect(jan).toHaveLength(31);
    expect(dec.find((d) => d.date === '2024-12-31')!.sets).toHaveLength(1);
    expect(dec.find((d) => d.date === '2024-12-31')!.sessionIds).toEqual([sessions[0].id]);
    expect(jan.find((d) => d.date === '2025-01-02')!.sets.map((s) => s.id)).toEqual(['rs2']);
    expect(jan.find((d) => d.date === '2025-01-02')!.sessionIds).toEqual(['s2']);
  });

  it('月视图从周一开始,前后补空格,长度是 7 的倍数', () => {
    const dec = monthGrid('2024-12'); // 2024-12-01 是周日 → 前面补 6 格
    expect(dec).toHaveLength(42);
    expect(dec[0]).toBeNull();
    expect(dec[6]).toBe('2024-12-01');
    expect(dec.filter(Boolean)).toHaveLength(31);
    const feb = monthGrid('2025-02'); // 2025-02-01 是周六 → 补 5 格,28 天 → 前面 5 + 28 = 33 → 35
    expect(feb).toHaveLength(35);
    expect(feb[5]).toBe('2025-02-01');
    expect(monthGrid('2025-03').every((c) => c === null || /^\d{4}-\d{2}-\d{2}$/.test(c))).toBe(true);
  });

  it('activeMonths 汇总降序、去重、忽略坏日期', () => {
    const sets = [set({ setDate: '2025-01-04' }), set({ id: 'x', setDate: '坏' })];
    const sessions = [session({ date: '2025-03-01' }), session({ id: 's2', date: '2024-12-25' })];
    expect(activeMonths(sets, sessions)).toEqual(['2025-03', '2025-01', '2024-12']);
  });
});
