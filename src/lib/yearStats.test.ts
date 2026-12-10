import { describe, expect, it } from 'vitest';
import type { Session } from '@/types';
import { availableYears, yearStats } from './yearStats';

function mkSession(
  id: string,
  date: string,
  gym: string | undefined,
  climbs: Array<{ grade: number; result: 'send' | 'flash' | 'project'; attempts?: number }>,
): Session {
  const ts = Date.parse(`${date}T18:00:00Z`);
  return {
    id,
    date,
    gym,
    startedAt: ts,
    endedAt: ts + 3600_000,
    climbs: climbs.map((c, idx) => ({
      id: `${id}-c${idx}`,
      sessionId: id,
      grade: c.grade as Session['climbs'][number]['grade'],
      result: c.result,
      attempts: c.attempts ?? 1,
      createdAt: ts + idx * 60_000,
    })),
  };
}

describe('yearStats 年度报告引擎', () => {
  it('空年份返回安全零值与 isCompact=true', () => {
    const stat = yearStats([], 2026);
    expect(stat.sessions).toBe(0);
    expect(stat.climbs).toBe(0);
    expect(stat.sendRate).toBe(0);
    expect(stat.hardestSend).toBeNull();
    expect(stat.monthly).toHaveLength(12);
    expect(stat.breakthroughs).toHaveLength(0);
    expect(stat.topGym).toBeNull();
    expect(stat.isCompact).toBe(true);
  });

  it('正确计算破级时间线、岩馆归一聚合、最磨完攀与连续周数', () => {
    const sessions: Session[] = [
      // 去年最高 V3，用于验证 isAllTimePB
      mkSession('prev', '2025-11-10', '岩时', [{ grade: 3, result: 'send', attempts: 2 }]),
      // 2026 连续 3 周 + 岩馆同义名归并
      mkSession('s1', '2026-01-05', '岩时', [
        { grade: 2, result: 'flash', attempts: 1 },
        { grade: 3, result: 'send', attempts: 4 },
      ]),
      mkSession('s2', '2026-01-12', '岩时攀岩馆', [
        { grade: 4, result: 'send', attempts: 7 },
        { grade: 5, result: 'project', attempts: 10 }, // 未完攀不入 grindiest
      ]),
      mkSession('s3', '2026-01-19', '岩时攀岩馆', [
        { grade: 5, result: 'send', attempts: 3 },
      ]),
      mkSession('s4', '2026-03-08', '香蕉攀岩 后海汇店', [
        { grade: 5, result: 'flash', attempts: 1 },
      ]),
      mkSession('s5', '2026-06-14', '香蕉攀岩 后海汇店', [
        { grade: 6, result: 'send', attempts: 5 },
      ]),
    ];

    const stat = yearStats(sessions, 2026);
    expect(stat.sessions).toBe(5);
    expect(stat.isCompact).toBe(false);
    expect(stat.climbs).toBe(7);
    expect(stat.sends).toBe(6);
    expect(stat.flashes).toBe(2);
    expect(stat.hardestSend).toBe(6);
    expect(stat.hardestFlash).toBe(5);
    expect(stat.activeMonths).toBe(3);
    expect(stat.bestStreakWeeks).toBe(3);

    // 岩馆归一：「岩时」+ 2次「岩时攀岩馆」归为同一家 3 场，显示名取高频「岩时攀岩馆」
    expect(stat.uniqueGyms).toBe(2);
    expect(stat.topGym?.name).toBe('岩时攀岩馆');
    expect(stat.topGym?.sessions).toBe(3);

    // 破级时间线：V2 -> V3 -> V4(PB) -> V5(PB) -> V6(PB)
    expect(stat.breakthroughs.map((b) => [b.grade, b.isAllTimePB])).toEqual([
      [2, false],
      [3, false],
      [4, true],
      [5, true],
      [6, true],
    ]);

    // 最磨完攀：只看已完攀，排除 10 次未完攀的 V5 project，应为 7 次完攀的 V4
    expect(stat.grindiest?.grade).toBe(4);
    expect(stat.grindiest?.attempts).toBe(7);
    expect(stat.bestMonth?.month).toBe(1);
    expect(stat.bestSession).not.toBeNull();
  });

  it('<5 次进馆进入简版模式', () => {
    const sessions = [
      mkSession('s1', '2026-08-01', '香蕉攀岩 后海汇店', [{ grade: 3, result: 'send' }]),
      mkSession('s2', '2026-08-08', '香蕉攀岩 后海汇店', [{ grade: 4, result: 'flash' }]),
    ];
    const stat = yearStats(sessions, 2026);
    expect(stat.isCompact).toBe(true);
    expect(stat.sessions).toBe(2);
  });

  it('availableYears 返回去重降序年份并包含兜底年份', () => {
    const sessions = [
      mkSession('a', '2024-05-01', 'A', []),
      mkSession('b', '2026-12-01', 'B', []),
    ];
    expect(availableYears(sessions, 2026)).toEqual([2026, 2024]);
    expect(availableYears([], 2026)).toEqual([2026]);
  });
});
