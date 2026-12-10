import { describe, it, expect } from 'vitest';
import type { Climb, ClimbResult, Session } from '@/types';
import { addDays, addMonths, currentYM, toDateStr, weekStart } from '@/lib/date';
import {
  totals, gradeDistribution, monthlyBuckets, monthStats, progressSeries, heatmap, streaks,
} from './stats';

let seq = 0;

function climb(result: ClimbResult, grade: number, attempts: number, extra: Partial<Climb> = {}): Climb {
  seq += 1;
  return { id: `c${seq}`, sessionId: 's', grade, attempts, result, createdAt: seq, ...extra };
}

function session(date: string, climbs: Climb[], id = `s${date}-${seq++}`): Session {
  const [y, m, d] = date.split('-').map(Number);
  const startedAt = new Date(y, m - 1, d, 19, 0).getTime();
  return { id, date, startedAt, endedAt: startedAt + 60 * 60 * 1000, climbs: climbs.map((c) => ({ ...c, sessionId: id })) };
}

const today = toDateStr();
const thisWeek = weekStart(today);
const weekAgo = (n: number) => addDays(thisWeek, -7 * n);
const monthAgo = (n: number) => addMonths(currentYM(), -n);

describe('空数据', () => {
  it('totals 全零、比率为 0、最难为 null', () => {
    expect(totals([])).toEqual({
      sessions: 0, climbs: 0, sends: 0, flashes: 0, attempts: 0,
      sendRate: 0, flashRate: 0, hardestSend: null, hardestFlash: null,
    });
  });

  it('gradeDistribution 为空数组', () => {
    expect(gradeDistribution([])).toEqual([]);
  });

  it('monthlyBuckets 补齐 N 个空月,升序,末月为当前月', () => {
    const buckets = monthlyBuckets([], 6);
    expect(buckets).toHaveLength(6);
    expect(buckets[5].ym).toBe(currentYM());
    expect(buckets[0].ym).toBe(addMonths(currentYM(), -5));
    for (const b of buckets) {
      expect(b).toMatchObject({ sessions: 0, climbs: 0, sends: 0, flashes: 0, sendRate: 0, hardestSend: null });
    }
  });

  it('monthStats 不抛错且各字段为空态', () => {
    const m = monthStats([], '2025-03');
    expect(m).toMatchObject({
      ym: '2025-03', sessions: 0, climbs: 0, sends: 0, flashes: 0, attempts: 0,
      sendRate: 0, flashRate: 0, hardestSend: null, hardestFlash: null,
      activeDays: 0, days: [], bestDay: null, grindiest: null, gradeDist: [], prev: null, delta: null,
    });
  });

  it('progressSeries 为空数组', () => {
    expect(progressSeries([])).toEqual([]);
  });

  it('heatmap 返回 N 天且全为 0,末位是今天', () => {
    const cells = heatmap([], 7);
    expect(cells).toHaveLength(7);
    expect(cells[6]).toEqual({ date: today, count: 0 });
    expect(cells.every((c) => c.count === 0)).toBe(true);
  });

  it('streaks 为 0', () => {
    expect(streaks([])).toEqual({ currentWeeks: 0, bestWeeks: 0 });
  });
});

describe('totals', () => {
  const sessions = [
    session('2025-01-10', [
      climb('flash', 2, 1),
      climb('send', 4, 3),
      climb('project', 6, 5),
    ]),
    session('2025-01-20', [climb('send', 5, 2)]),
  ];

  it('完攀 = send + flash,flash 是子集', () => {
    const t = totals(sessions);
    expect(t.sessions).toBe(2);
    expect(t.climbs).toBe(4);
    expect(t.sends).toBe(3);
    expect(t.flashes).toBe(1);
    expect(t.attempts).toBe(11); // 1+3+5+2,project 的尝试也计入
    expect(t.sendRate).toBeCloseTo(0.75);
    expect(t.flashRate).toBeCloseTo(0.25);
  });

  it('最难完攀含 flash;最难 flash 只算 flash', () => {
    const t = totals(sessions);
    expect(t.hardestSend).toBe(5);
    expect(t.hardestFlash).toBe(2);
  });

  it('只有 project:完攀为 0、比率为 0、最难为 null,尝试仍计入', () => {
    const t = totals([session('2025-02-01', [climb('project', 7, 4), climb('project', 3, 1)])]);
    expect(t.sends).toBe(0);
    expect(t.flashes).toBe(0);
    expect(t.sendRate).toBe(0);
    expect(t.flashRate).toBe(0);
    expect(t.hardestSend).toBeNull();
    expect(t.hardestFlash).toBeNull();
    expect(t.attempts).toBe(5);
  });

  it('分母为 0(session 存在但无线路)时比率是 0 而非 NaN', () => {
    const t = totals([session('2025-02-02', [])]);
    expect(t.sessions).toBe(1);
    expect(t.climbs).toBe(0);
    expect(t.sendRate).toBe(0);
    expect(t.flashRate).toBe(0);
    expect(Number.isNaN(t.sendRate)).toBe(false);
  });

  it('attempts 异常值(0 / NaN / 小数)按 1 计', () => {
    expect(totals([session('2025-02-03', [climb('project', 3, 0)])]).attempts).toBe(1);
    expect(totals([session('2025-02-03', [climb('project', 3, NaN)])]).attempts).toBe(1);
    expect(totals([session('2025-02-03', [climb('project', 3, 2.7)])]).attempts).toBe(2);
  });

  it('难度是 NaN 的脏数据不会把 hardestSend 变成 NaN', () => {
    const t = totals([session('2025-02-04', [climb('send', NaN, 2), climb('send', 5, 2)])]);
    expect(t.hardestSend).toBe(5);
    expect(Number.isNaN(t.hardestSend)).toBe(false);
    expect(totals([session('2025-02-04', [climb('send', NaN, 2)])]).hardestSend).toBe(0);
  });
});

describe('gradeDistribution', () => {
  it('补齐 0..最大难度,空档为 0', () => {
    const dist = gradeDistribution([
      session('2025-01-01', [
        climb('flash', 2, 1),
        climb('send', 2, 3),
        climb('project', 2, 2),
        climb('send', 5, 2),
      ]),
    ]);
    expect(dist.map((b) => b.grade)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(dist[2]).toEqual({ grade: 2, total: 3, sends: 2, flashes: 1 });
    expect(dist[0]).toEqual({ grade: 0, total: 0, sends: 0, flashes: 0 });
    expect(dist[5]).toEqual({ grade: 5, total: 1, sends: 1, flashes: 0 });
  });

  it('只有 project 的难度也计入 total,但不计入 sends', () => {
    const dist = gradeDistribution([session('2025-01-01', [climb('project', 1, 3)])]);
    expect(dist).toHaveLength(2);
    expect(dist[1]).toEqual({ grade: 1, total: 1, sends: 0, flashes: 0 });
  });

  it('超出 V12 的脏数据会被并进 V12 桶', () => {
    const dist = gradeDistribution([session('2025-01-01', [climb('send', 20, 2)])]);
    expect(dist).toHaveLength(13);
    expect(dist[12]).toEqual({ grade: 12, total: 1, sends: 1, flashes: 0 });
  });

  it('难度是 NaN / null 的脏数据不抛错,并进 V0', () => {
    const dist = gradeDistribution([
      session('2025-01-01', [climb('send', NaN, 2), climb('flash', null as unknown as number, 1)]),
    ]);
    expect(dist).toHaveLength(1);
    expect(dist[0]).toEqual({ grade: 0, total: 2, sends: 2, flashes: 1 });
  });
});

describe('monthlyBuckets', () => {
  const sessions = [
    session(`${monthAgo(2)}-10`, [climb('flash', 3, 1), climb('send', 4, 2)]),
    session(`${monthAgo(0)}-03`, [climb('project', 5, 2)]),
  ];

  it('近 3 月,中间空月也占位', () => {
    const buckets = monthlyBuckets(sessions, 3);
    expect(buckets.map((b) => b.ym)).toEqual([monthAgo(2), monthAgo(1), monthAgo(0)]);
    expect(buckets[0]).toMatchObject({ sessions: 1, climbs: 2, sends: 2, flashes: 1, sendRate: 1, hardestSend: 4 });
    expect(buckets[1]).toMatchObject({ sessions: 0, climbs: 0, sendRate: 0, hardestSend: null });
    expect(buckets[2]).toMatchObject({ sessions: 1, climbs: 1, sends: 0, flashes: 0, sendRate: 0, hardestSend: null });
  });

  it('months 非法时至少返回 1 个月', () => {
    expect(monthlyBuckets(sessions, 0)).toHaveLength(1);
    expect(monthlyBuckets(sessions, -3)).toHaveLength(1);
  });

  it('数据跨度超过 N 月时只取最近的 N 月', () => {
    const long = [session(`${addMonths(currentYM(), -10)}-05`, [climb('send', 1, 2)])];
    const buckets = monthlyBuckets(long, 6);
    expect(buckets).toHaveLength(6);
    expect(buckets[5].ym).toBe(currentYM());
    expect(buckets.reduce((n, b) => n + b.climbs, 0)).toBe(0);
  });
});

describe('monthStats', () => {
  const sessions = [
    session('2024-12-31', [climb('send', 3, 2)]),
    session('2025-01-05', [climb('flash', 2, 1), climb('send', 4, 6), climb('project', 6, 3)]),
    session('2025-01-05', [climb('send', 3, 2)]), // 同一天第二场
    session('2025-01-20', [climb('flash', 5, 1)]),
    session('2025-02-01', [climb('project', 2, 1)]),
  ];

  it('按本地月份切分,跨年取上月正确', () => {
    const jan = monthStats(sessions, '2025-01');
    expect(jan.climbs).toBe(5);
    expect(jan.sessions).toBe(3);
    expect(jan.activeDays).toBe(2);
    expect(jan.days).toEqual(['2025-01-05', '2025-01-20']);
    expect(jan.hardestSend).toBe(5);
    expect(jan.hardestFlash).toBe(5);
    expect(jan.prev?.climbs).toBe(1);
    expect(jan.delta?.climbs).toBe(4);
    expect(jan.delta?.sessions).toBe(2);
    expect(jan.delta?.sendRate).toBeCloseTo(4 / 5 - 1);
  });

  it('bestDay 取当日线路最多的一天(同日多场累加)', () => {
    const jan = monthStats(sessions, '2025-01');
    expect(jan.bestDay).toEqual({ date: '2025-01-05', climbs: 4, sends: 3 });
  });

  it('bestDay 线路数相同时取完攀更多的一天', () => {
    const tie = [
      session('2025-06-01', [climb('project', 4, 2), climb('project', 4, 2)]),
      session('2025-06-02', [climb('flash', 4, 1), climb('send', 4, 3)]),
    ];
    expect(monthStats(tie, '2025-06').bestDay).toEqual({ date: '2025-06-02', climbs: 2, sends: 2 });
  });

  it('grindiest 取完攀线路里尝试最多的一条,project 不算', () => {
    const jan = monthStats(sessions, '2025-01');
    expect(jan.grindiest).toMatchObject({ grade: 4, attempts: 6, date: '2025-01-05' });
    expect(jan.grindiest?.name).toBeUndefined();
  });

  it('grindiest 带线路名', () => {
    const named = [session('2025-03-02', [climb('send', 5, 12, { name: '那条黄色的' })])];
    expect(monthStats(named, '2025-03').grindiest).toMatchObject({ name: '那条黄色的', attempts: 12 });
  });

  it('grindiest 尝试次数并列时取更晚的日期,且与输入顺序无关', () => {
    const early = session('2025-04-02', [climb('send', 5, 6)]);
    const late = session('2025-04-20', [climb('send', 5, 6)]);
    expect(monthStats([early, late], '2025-04').grindiest?.date).toBe('2025-04-20');
    expect(monthStats([late, early], '2025-04').grindiest?.date).toBe('2025-04-20');
  });

  it('gradeDist 只含当月', () => {
    const jan = monthStats(sessions, '2025-01');
    expect(jan.gradeDist.map((b) => b.grade)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(jan.gradeDist[6]).toEqual({ grade: 6, total: 1, sends: 0, flashes: 0 });
  });

  it('上月无数据时 prev / delta 为 null;空月份比率为 0', () => {
    const apr = monthStats(sessions, '2025-04');
    expect(apr.prev).toBeNull();
    expect(apr.delta).toBeNull();
    expect(apr.sendRate).toBe(0);
    expect(apr.bestDay).toBeNull();
  });

  it('当月有场次但无线路:activeDays 计入、bestDay 为 null', () => {
    const m = monthStats([session('2025-05-01', [])], '2025-05');
    expect(m.activeDays).toBe(1);
    expect(m.climbs).toBe(0);
    expect(m.bestDay).toBeNull();
    expect(m.sendRate).toBe(0);
  });
});

describe('progressSeries', () => {
  it('按数据跨度逐月连续,中间空月 hardestSend=null', () => {
    const sessions = [
      session('2024-11-10', [climb('send', 3, 2)]),
      session('2025-01-05', [climb('flash', 4, 1), climb('project', 6, 2)]),
    ];
    const series = progressSeries(sessions);
    expect(series.map((p) => p.ym)).toEqual(['2024-11', '2024-12', '2025-01']);
    expect(series[0]).toEqual({ ym: '2024-11', hardestSend: 3, sendRate: 1 });
    expect(series[1]).toEqual({ ym: '2024-12', hardestSend: null, sendRate: 0 });
    expect(series[2]).toEqual({ ym: '2025-01', hardestSend: 4, sendRate: 0.5 });
  });

  it('单月数据只有一点', () => {
    const series = progressSeries([session('2025-01-05', [climb('project', 4, 2)])]);
    expect(series).toEqual([{ ym: '2025-01', hardestSend: null, sendRate: 0 }]);
  });
});

describe('heatmap', () => {
  it('按天汇总线路数,日期升序,末位是今天', () => {
    const sessions = [
      session(today, [climb('flash', 1, 1), climb('send', 2, 2)]),
      session(addDays(today, -3), [climb('project', 3, 2)]),
    ];
    const cells = heatmap(sessions, 30);
    expect(cells).toHaveLength(30);
    expect(cells[29]).toEqual({ date: today, count: 2 });
    expect(cells[26]).toEqual({ date: addDays(today, -3), count: 1 });
    const dates = cells.map((c) => c.date);
    expect([...dates].sort()).toEqual(dates);
  });

  it('窗口外的记录不计入', () => {
    const cells = heatmap([session(addDays(today, -100), [climb('send', 1, 2)])], 14);
    expect(cells.every((c) => c.count === 0)).toBe(true);
  });

  it('空场次不产生格子数据', () => {
    const cells = heatmap([session(today, [])], 7);
    expect(cells[6]).toEqual({ date: today, count: 0 });
  });
});

describe('streaks', () => {
  const withClimb = (date: string) => session(date, [climb('flash', 2, 1)]);

  it('连续 3 周(含本周)', () => {
    const s = [withClimb(weekAgo(0)), withClimb(weekAgo(1)), withClimb(weekAgo(2))];
    expect(streaks(s)).toEqual({ currentWeeks: 3, bestWeeks: 3 });
  });

  it('本周无记录、上周有时连击保持', () => {
    const s = [withClimb(weekAgo(1)), withClimb(weekAgo(2))];
    expect(streaks(s).currentWeeks).toBe(2);
  });

  it('断档终止当前连击,最佳仍记录历史最长', () => {
    const s = [withClimb(weekAgo(0)), withClimb(weekAgo(2)), withClimb(weekAgo(6)), withClimb(weekAgo(7)), withClimb(weekAgo(8)), withClimb(weekAgo(9))];
    const r = streaks(s);
    expect(r.currentWeeks).toBe(1);
    expect(r.bestWeeks).toBe(4);
  });

  it('本周与上周都无记录时当前连击为 0', () => {
    expect(streaks([withClimb(weekAgo(3))]).currentWeeks).toBe(0);
  });

  it('无线路的场次不算连击', () => {
    expect(streaks([session(weekAgo(0), [])])).toEqual({ currentWeeks: 0, bestWeeks: 0 });
  });

  it('同周多场只算一周', () => {
    const s = [withClimb(weekAgo(0)), withClimb(addDays(weekAgo(0), 2))];
    expect(streaks(s)).toEqual({ currentWeeks: 1, bestWeeks: 1 });
  });
});
