import { describe, expect, it } from 'vitest';
import type { Session } from '@/types';
import {
  computeMultiSportLiteSummary,
  formatHoursShort,
  pickLatestUnifiedWorkout,
  type LiteRawActivity,
} from './summaryLite';

describe('summaryLite', () => {
  const nowMs = Date.parse('2026-12-12T12:00:00.000Z');
  const climbSession: Session = {
    id: 's1',
    date: '2026-12-10',
    startedAt: nowMs - 2 * 86_400_000,
    endedAt: nowMs - 2 * 86_400_000 + 5400_000,
    gym: '香蕉攀岩 后海汇店',
    watch: { source: 'apple', calories: 420, durationSec: 5400 },
    climbs: [
      { id: 'c1', sessionId: 's1', grade: 4, attempts: 1, result: 'flash', createdAt: nowMs - 2 * 86_400_000 + 600_000 },
    ],
  };
  const runAct: LiteRawActivity = {
    id: 'a1',
    sport: 'running',
    date: '2026-12-12',
    startedAt: nowMs - 3600_000,
    endedAt: nowMs - 1800_000,
    location: '深圳湾公园',
    watch: { calories: 310, avgHr: 152 },
    metrics: { distanceKm: 5.2 },
  };

  it('aggregates climbing and extra sports accurately', () => {
    const sum = computeMultiSportLiteSummary([climbSession], [runAct], nowMs);
    expect(sum.totalCount).toBe(2);
    expect(sum.activeSportCount).toBe(2);
    expect(sum.activeDays).toBe(2);
    expect(sum.recent7dCount).toBe(2);
    expect(sum.totalCalories).toBe(730);
    expect(sum.perSportCounts.climbing).toBe(1);
    expect(sum.perSportCounts.running).toBe(1);
  });

  it('picks newest workout across climbing and other sports', () => {
    const latest = pickLatestUnifiedWorkout(climbSession, runAct);
    expect(latest?.sport).toBe('running');
    expect(latest?.badgeVal).toBe('5.2');
    expect(latest?.to).toBe('/sports?focus=running');

    const climbOnly = pickLatestUnifiedWorkout(climbSession, null);
    expect(climbOnly?.sport).toBe('climbing');
    expect(climbOnly?.badgeVal).toBe('V4');
  });

  it('formats durations compactly', () => {
    expect(formatHoursShort(1800)).toBe('30m');
    expect(formatHoursShort(5400)).toBe('1.5h');
    expect(formatHoursShort(43200)).toBe('12h');
  });

  it('computes cross-sport consecutive streak days accurately', () => {
    const day10: Session = { ...climbSession, id: 's10', date: '2026-12-10' };
    const day11: LiteRawActivity = { ...runAct, id: 'a11', date: '2026-12-11', startedAt: nowMs - 86_400_000 };
    const day12: LiteRawActivity = { ...runAct, id: 'a12', date: '2026-12-12', startedAt: nowMs - 3600_000 };

    // 连续 3 天（今天已打卡）
    expect(computeMultiSportLiteSummary([day10], [day11, day12], nowMs).streakDays).toBe(3);
    // 今天还没练但昨天和前天连续练了 → 保留 2 天连击势能
    expect(computeMultiSportLiteSummary([day10], [day11], nowMs).streakDays).toBe(2);
    // 只有前天，昨天和今天都断了 → 0
    expect(computeMultiSportLiteSummary([day10], [], nowMs).streakDays).toBe(0);
  });
});
