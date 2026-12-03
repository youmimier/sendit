import { describe, expect, it } from 'vitest';
import type { Climb, Session } from '@/types';
import { filterSessions, groupByMonth } from './filters';

const climb = (over: Partial<Climb> = {}): Climb => ({
  id: 'c', sessionId: 's', grade: 3, attempts: 2, result: 'send', createdAt: 0, ...over,
});

const session = (id: string, date: string, startedAt: number, climbs: Climb[] = []): Session => ({
  id, date, startedAt, endedAt: startedAt + 1000, climbs,
});

describe('历史筛选', () => {
  const sessions = [
    session('a', '2025-03-10', 300, [climb({ id: 'c1', result: 'flash', grade: 2 })]),
    session('b', '2025-03-01', 200, [climb({ id: 'c2', grade: 5 })]),
    session('c', '2025-02-20', 100, [climb({ id: 'c3', grade: 1 })]),
  ];
  const now = new Date(2025, 2, 15);

  it('全部', () => {
    expect(filterSessions(sessions, 'all', now)).toHaveLength(3);
  });

  it('本月只留当月', () => {
    expect(filterSessions(sessions, 'month', now).map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('含 FLASH', () => {
    expect(filterSessions(sessions, 'flash', now).map((s) => s.id)).toEqual(['a']);
  });

  it('含 V4+', () => {
    expect(filterSessions(sessions, 'v4', now).map((s) => s.id)).toEqual(['b']);
  });
});

describe('按月分组', () => {
  it('月份倒序,组内场次倒序', () => {
    const sessions = [
      session('old', '2025-01-05', 100),
      session('new', '2025-03-09', 300),
      session('mid', '2025-03-02', 200),
    ];
    const groups = groupByMonth(sessions);
    expect(groups.map((g) => g.ym)).toEqual(['2025-03', '2025-01']);
    expect(groups[0].sessions.map((s) => s.id)).toEqual(['new', 'mid']);
  });

  it('空数组安全', () => {
    expect(groupByMonth([])).toEqual([]);
  });
});
