import { describe, expect, it } from 'vitest';
import type { Climb, Session } from '@/types';
import {
  extractGymFilters,
  filterSessions,
  filterSessionsByGym,
  filterSessionsByQuery,
  groupByMonth,
} from './filters';

const climb = (over: Partial<Climb> = {}): Climb => ({
  id: 'c', sessionId: 's', grade: 3, attempts: 2, result: 'send', createdAt: 0, ...over,
});

const session = (
  id: string,
  date: string,
  startedAt: number,
  climbs: Climb[] = [],
  gym?: string,
): Session => ({
  id, date, startedAt, endedAt: startedAt + 1000, climbs, gym,
});

describe('历史筛选', () => {
  const sessions = [
    session('a', '2025-03-10', 300, [climb({ id: 'c1', result: 'flash', grade: 2 })], '岩时攀岩馆'),
    session('b', '2025-03-01', 200, [climb({ id: 'c2', grade: 5 })], '香蕉攀岩'),
    session('c', '2025-02-20', 100, [climb({ id: 'c3', grade: 1 })], '岩时'),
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

  it('按岩馆归一提取筛选芯片并按频次排序', () => {
    const gyms = extractGymFilters(sessions);
    expect(gyms).toHaveLength(2);
    expect(gyms[0]).toMatchObject({ key: '岩时', count: 2 });
    expect(gyms[1]).toMatchObject({ key: '香蕉', count: 1 });
  });

  it('按岩馆归一筛选匹配同一家馆的不同写法', () => {
    expect(filterSessionsByGym(sessions, '岩时').map((s) => s.id)).toEqual(['a', 'c']);
    expect(filterSessionsByGym(sessions, null)).toHaveLength(3);
  });

  it('按关键词实时检索岩馆、线路名、备注和难度', () => {
    const rich: Session[] = [
      { ...sessions[0], note: '手有点酸但很稳' },
      { ...sessions[1], climbs: [climb({ id: 'c2', grade: 5, name: '蓝点屋檐' })] },
      sessions[2],
    ];
    expect(filterSessionsByQuery(rich, '蓝点').map((s) => s.id)).toEqual(['b']);
    expect(filterSessionsByQuery(rich, '手有点酸').map((s) => s.id)).toEqual(['a']);
    expect(filterSessionsByQuery(rich, 'v5').map((s) => s.id)).toEqual(['b']);
    expect(filterSessionsByQuery(rich, '   ')).toHaveLength(3);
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
