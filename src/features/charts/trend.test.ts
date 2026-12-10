import { describe, it, expect } from 'vitest';
import type { MonthBucket } from '@/lib/stats';
import { rateRuns } from './trend';

const bucket = (ym: string, sessions: number, sendRate: number, climbs = sessions * 2): MonthBucket => ({
  ym, sessions, climbs, sends: 0, flashes: 0, sendRate, hardestSend: null,
});

describe('rateRuns(月度趋势完攀率折线分段)', () => {
  it('没有攀岩的月份把线断开', () => {
    const runs = rateRuns([
      bucket('2026-05', 0, 0),
      bucket('2026-06', 2, 0.5),
      bucket('2026-07', 3, 0.6),
      bucket('2026-08', 0, 0),
      bucket('2026-09', 1, 1),
    ]);
    expect(runs).toEqual([
      [{ index: 1, rate: 0.5 }, { index: 2, rate: 0.6 }],
      [{ index: 4, rate: 1 }],
    ]);
  });

  it('全部空月时没有任何线段', () => {
    expect(rateRuns([bucket('2026-05', 0, 0), bucket('2026-06', 0, 0)])).toEqual([]);
  });

  it('空数据不抛错', () => {
    expect(rateRuns([])).toEqual([]);
  });

  it('有出勤但没完攀(完攀率 0)仍算有效点,不断线', () => {
    const runs = rateRuns([bucket('2026-05', 1, 0), bucket('2026-06', 1, 0.5)]);
    expect(runs).toEqual([[{ index: 0, rate: 0 }, { index: 1, rate: 0.5 }]]);
  });

  it('开了场次但一条线路都没记的月份,不画 0% 假点', () => {
    // 完攀率是 0/0 = 0,画出来会读成「这个月一条都没完攀」,其实只是没记线路
    const runs = rateRuns([
      bucket('2026-05', 1, 0.5),
      bucket('2026-06', 2, 0, 0),
      bucket('2026-07', 1, 0.8),
    ]);
    expect(runs).toEqual([[{ index: 0, rate: 0.5 }], [{ index: 2, rate: 0.8 }]]);
  });
});
