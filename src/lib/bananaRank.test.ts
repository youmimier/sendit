import { describe, it, expect } from 'vitest';
import type { Session } from '@/types';
import { computeBananaRank } from './bananaRank';

function makeSessions(count: number, climbsPerSession: number, grade: number): Session[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `s-${i}`,
    date: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`,
    startedAt: 1700000000000 + i * 86400000,
    endedAt: 1700003600000 + i * 86400000,
    gym: '香蕉攀岩',
    climbs: Array.from({ length: climbsPerSession }, (__, k) => ({
      id: `c-${i}-${k}`,
      sessionId: `s-${i}`,
      grade,
      result: k === 0 ? 'flash' : 'send',
      attempts: k === 0 ? 1 : 2,
      createdAt: 1700000000000 + i * 86400000 + k * 1000,
    })),
  }));
}

describe('computeBananaRank 香蕉成长等级', () => {
  it('空数据为 Lv.1 香蕉新手', () => {
    const r = computeBananaRank([]);
    expect(r.tier.id).toBe('rookie');
    expect(r.tier.title).toBe('香蕉新手');
    expect(r.nextTier?.title).toBe('香蕉选手');
  });

  it('纯签到不达难度无法升级（10 场但只爬 V0 仍是香蕉新手）', () => {
    const r = computeBananaRank(makeSessions(10, 5, 0));
    expect(r.tier.id).toBe('rookie');
    expect(r.nextHint).toContain('V2');
  });

  it('满足 V2 + 5 完攀 + 2 场晋级香蕉选手', () => {
    const r = computeBananaRank(makeSessions(2, 3, 2));
    expect(r.tier.id).toBe('player');
    expect(r.tier.title).toBe('香蕉选手');
  });

  it('满足 V4 + 20 完攀 + 5 场晋级攀墙香蕉', () => {
    const r = computeBananaRank(makeSessions(5, 4, 4));
    expect(r.tier.id).toBe('wall');
    expect(r.tier.title).toBe('攀墙香蕉');
  });

  it('满足 V6 + 45 完攀 + 10 场晋级香蕉战神', () => {
    const r = computeBananaRank(makeSessions(10, 5, 6));
    expect(r.tier.id).toBe('warrior');
    expect(r.tier.title).toBe('香蕉战神');
  });

  it('满足 V8 + 80 完攀 + 18 场登顶终极大香蕉', () => {
    const r = computeBananaRank(makeSessions(20, 5, 8));
    expect(r.tier.id).toBe('ultimate');
    expect(r.tier.title).toBe('终极大香蕉');
    expect(r.nextTier).toBeNull();
    expect(r.progress).toBe(1);
  });
});
