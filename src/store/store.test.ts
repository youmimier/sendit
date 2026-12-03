import { describe, it, expect, beforeEach } from 'vitest';

// node 环境没有 localStorage,给 persist 一个内存实现
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

import { useStore, normalizeClimb } from './index';
import { generateDemoSessions } from '@/lib/seed';

const S = () => useStore.getState();

describe('store 不变量', () => {
  beforeEach(() => S().clearAll());

  it('flash 强制 attempts=1', () => {
    expect(normalizeClimb({ result: 'flash', attempts: 4 })).toMatchObject({ result: 'flash', attempts: 1 });
  });
  it('send 且 attempts=1 → 视为 flash', () => {
    expect(normalizeClimb({ result: 'send', attempts: 1 })).toMatchObject({ result: 'flash', attempts: 1 });
  });
  it('project 保留 attempts,下限 1', () => {
    expect(normalizeClimb({ result: 'project', attempts: 0 })).toMatchObject({ result: 'project', attempts: 1 });
  });
  it('同时最多一个进行中 Session', () => {
    const a = S().startSession();
    const b = S().startSession();
    expect(a).toBe(b);
    expect(S().sessions.filter((s) => !s.endedAt)).toHaveLength(1);
  });
  it('结束后 activeSessionId 清空,可再开新的', () => {
    const a = S().startSession();
    S().endSession(a);
    expect(S().activeSessionId).toBeNull();
    expect(S().startSession()).not.toBe(a);
  });
  it('addClimb 写入并更新 lastGrade', () => {
    const id = S().startSession();
    S().addClimb(id, { grade: 5, attempts: 3, result: 'send' });
    expect(S().lastGrade).toBe(5);
    expect(S().sessions[0].climbs).toHaveLength(1);
  });
  it('导出再导入保持一致,坏数据被拒', () => {
    S().loadDemo();
    const json = S().exportJSON();
    const n = S().sessions.length;
    S().clearAll();
    expect(S().importJSON(json).ok).toBe(true);
    expect(S().sessions).toHaveLength(n);
    expect(S().importJSON('not json').ok).toBe(false);
    expect(S().importJSON('{"sessions":[{"x":1}]}').ok).toBe(false);
  });
});

describe('seed 演示数据', () => {
  const sessions = generateDemoSessions(new Date(2025, 5, 15));
  const climbs = sessions.flatMap((s) => s.climbs);
  it('规模合理', () => {
    expect(sessions.length).toBeGreaterThan(15);
    expect(climbs.length).toBeGreaterThan(100);
  });
  it('满足不变量', () => {
    for (const c of climbs) {
      expect(c.attempts).toBeGreaterThanOrEqual(1);
      if (c.result === 'flash') expect(c.attempts).toBe(1);
      if (c.result === 'send') expect(c.attempts).toBeGreaterThanOrEqual(2);
    }
  });
  it('三种结果都有、有钉子户、有 ≥10 完攀的大场次', () => {
    expect(new Set(climbs.map((c) => c.result)).size).toBe(3);
    expect(climbs.some((c) => c.result === 'send' && c.attempts >= 10)).toBe(true);
    expect(sessions.some((s) => s.climbs.filter((c) => c.result !== 'project').length >= 10)).toBe(true);
  });
  it('无未来日期、全部已结束', () => {
    expect(sessions.every((s) => s.date <= '2025-06-15' && s.endedAt)).toBe(true);
  });
});

describe('seed 本月保证有数据', () => {
  it.each([new Date(2026, 11, 3), new Date(2025, 2, 1), new Date(2025, 5, 15)])('%s', (d) => {
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const s = generateDemoSessions(d).filter((x) => x.date.startsWith(ym));
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.date <= `${ym}-${String(d.getDate()).padStart(2, '0')}`)).toBe(true);
  });
});
