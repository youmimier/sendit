import { describe, it, expect } from 'vitest';
import type { Climb, ClimbResult, Session } from '@/types';
import { totals, gradeDistribution, monthlyBuckets, monthStats, progressSeries, heatmap, streaks } from './stats';
import { evaluate } from './achievements';
import { rateRuns } from '@/features/charts/trend';

// 随机数据的不变量测试:固定种子,结果可复现。
// 数据里故意掺脏值(NaN 难度、NaN/0 尝试次数、负难度),保证统计不会崩、不会出 NaN。

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const RESULTS: ClimbResult[] = ['flash', 'send', 'project'];

function makeSessions(rand: () => number, n: number): Session[] {
  const out: Session[] = [];
  for (let i = 0; i < n; i++) {
    const y = 2024 + Math.floor(rand() * 3);
    const m = 1 + Math.floor(rand() * 12);
    const d = 1 + Math.floor(rand() * 28);
    const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const startedAt = new Date(y, m - 1, d, 19).getTime();
    const climbs: Climb[] = [];
    const count = Math.floor(rand() * 8);
    for (let j = 0; j < count; j++) {
      const dirty = rand() < 0.05;
      climbs.push({
        id: `c${i}-${j}`,
        sessionId: `s${i}`,
        grade: dirty ? (rand() < 0.5 ? NaN : -3) : Math.floor(rand() * 14),
        attempts: dirty ? (rand() < 0.5 ? NaN : 0) : 1 + Math.floor(rand() * 12),
        result: RESULTS[Math.floor(rand() * 3)],
        createdAt: j,
      });
    }
    out.push({ id: `s${i}`, date, startedAt, endedAt: startedAt + 3_600_000, climbs });
  }
  return out;
}

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

describe('stats 不变量(随机 + 脏数据)', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}`, () => {
      const rand = rng(seed);
      const sessions = makeSessions(rand, 1 + Math.floor(rand() * 30));
      const t = totals(sessions);
      const dist = gradeDistribution(sessions);

      expect(t.sendRate).toBeGreaterThanOrEqual(0);
      expect(t.sendRate).toBeLessThanOrEqual(1);
      expect(t.flashRate).toBeGreaterThanOrEqual(0);
      expect(t.flashRate).toBeLessThanOrEqual(1);
      expect(t.hardestSend === null || (t.hardestSend >= 0 && t.hardestSend <= 12)).toBe(true);
      expect(t.hardestFlash === null || (t.hardestFlash >= 0 && t.hardestFlash <= 12)).toBe(true);

      // 分布必须和总数对得上
      expect(dist.reduce((n, b) => n + b.total, 0)).toBe(t.climbs);
      expect(dist.reduce((n, b) => n + b.sends, 0)).toBe(t.sends);
      expect(dist.reduce((n, b) => n + b.flashes, 0)).toBe(t.flashes);
      for (const b of dist) {
        expect(b.sends).toBeLessThanOrEqual(b.total);
        expect(b.flashes).toBeLessThanOrEqual(b.sends);
      }

      for (const b of monthlyBuckets(sessions, 6)) {
        expect(b.sendRate).toBeGreaterThanOrEqual(0);
        expect(b.sendRate).toBeLessThanOrEqual(1);
        expect(b.sends).toBeLessThanOrEqual(b.climbs);
      }

      for (const p of progressSeries(sessions)) {
        expect(p.sendRate).toBeGreaterThanOrEqual(0);
        expect(p.sendRate).toBeLessThanOrEqual(1);
        expect(p.hardestSend === null || (p.hardestSend >= 0 && p.hardestSend <= 12)).toBe(true);
      }

      const cells = heatmap(sessions, 30);
      expect(cells).toHaveLength(30);
      expect(cells.reduce((n, c) => n + c.count, 0)).toBeLessThanOrEqual(t.climbs);

      const st = streaks(sessions);
      expect(st.currentWeeks).toBeLessThanOrEqual(st.bestWeeks);

      for (const s of sessions) {
        const ym = s.date.slice(0, 7);
        const m = monthStats(sessions, ym);
        expect(m.climbs).toBeGreaterThanOrEqual(s.climbs.length);
        expect(m.sendRate).toBeGreaterThanOrEqual(0);
        expect(m.sendRate).toBeLessThanOrEqual(1);
        if (m.grindiest) {
          expect(m.grindiest.grade).toBeGreaterThanOrEqual(0);
          expect(m.grindiest.grade).toBeLessThanOrEqual(12);
        }

        // days 去重且升序,activeDays 与之一致
        expect(m.activeDays).toBe(m.days.length);
        expect(new Set(m.days).size).toBe(m.days.length);
        expect([...m.days].sort()).toEqual(m.days);

        // bestDay 必须是当月单日线路数的最大值
        const perDay = new Map<string, number>();
        for (const x of sessions.filter((y) => y.date.slice(0, 7) === ym)) {
          perDay.set(x.date, (perDay.get(x.date) ?? 0) + x.climbs.length);
        }
        const maxPerDay = Math.max(0, ...perDay.values());
        if (maxPerDay === 0) expect(m.bestDay).toBeNull();
        else expect(m.bestDay?.climbs).toBe(maxPerDay);

        // delta 与 prev 对得上
        if (m.prev) {
          expect(m.delta).not.toBeNull();
          expect(m.delta!.climbs).toBe(m.climbs - m.prev.climbs);
          expect(m.delta!.sessions).toBe(m.sessions - m.prev.sessions);
        } else {
          expect(m.delta).toBeNull();
        }
      }

      // 热力:窗口内每天的 count 必须等于当天线路数
      const windowStart = cells[0].date;
      const expected = new Map<string, number>();
      for (const s of sessions) {
        if (s.date < windowStart) continue;
        expected.set(s.date, (expected.get(s.date) ?? 0) + s.climbs.length);
      }
      for (const c of cells) expect(c.count).toBe(expected.get(c.date) ?? 0);
    });
  }
});

describe('achievements 不变量(随机 + 脏数据)', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}`, () => {
      const rand = rng(seed);
      const sessions = makeSessions(rand, 1 + Math.floor(rand() * 40));
      const maxDate = sessions.map((s) => s.date).sort().at(-1)!;
      for (const b of evaluate(sessions)) {
        expect(Number.isFinite(b.progress)).toBe(true);
        expect(b.progress).toBeGreaterThanOrEqual(0);
        expect(b.unlocked).toBe(b.progress >= b.def.target);
        if (b.unlocked) {
          expect(b.unlockedOn).toBeTruthy();
          expect(b.unlockedOn! <= maxDate).toBe(true);
        } else {
          expect(b.unlockedOn).toBeUndefined();
        }
      }
    });
  }
});

describe('rateRuns 不变量', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}`, () => {
      const rand = rng(seed);
      const sessions = makeSessions(rand, 1 + Math.floor(rand() * 30));
      const buckets = monthlyBuckets(sessions, 12);
      const runs = rateRuns(buckets);
      for (const run of runs) {
        expect(run.length).toBeGreaterThan(0);
        for (let i = 0; i < run.length; i++) {
          // 判据是 climbs:开了场次但没记线路的月份没有完攀率可言,不该有点
          expect(buckets[run[i].index].climbs).toBeGreaterThan(0);
          expect(run[i].rate).toBeGreaterThanOrEqual(0);
          expect(run[i].rate).toBeLessThanOrEqual(1);
          if (i > 0) expect(run[i].index).toBeGreaterThan(run[i - 1].index);
        }
      }
      const covered = new Set(runs.flat().map((p) => p.index));
      buckets.forEach((b, i) => {
        if (b.climbs > 0) expect(covered.has(i)).toBe(true);
      });
    });
  }
});
