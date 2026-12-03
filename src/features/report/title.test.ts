import { describe, it, expect } from 'vitest';
import type { MonthStats } from '@/lib/stats';
import type { Session } from '@/types';
import { monthTitle, sessionTitle } from './title';

function mk(patch: Partial<MonthStats> = {}): MonthStats {
  return {
    ym: '2025-03',
    sessions: 6,
    climbs: 20,
    sends: 12,
    flashes: 2,
    attempts: 50,
    sendRate: 0.6,
    flashRate: 0.1,
    hardestSend: 4,
    hardestFlash: 3,
    activeDays: 6,
    days: [],
    bestDay: null,
    grindiest: null,
    gradeDist: [],
    prev: null,
    delta: null,
    ...patch,
  };
}

describe('monthTitle', () => {
  it('空月份 → 沉睡的岩点', () => {
    expect(monthTitle(mk({ climbs: 0, sendRate: 0, flashes: 0 })).id).toBe('idle');
  });

  it('flash 达到 10 次 → FLASH 狂魔', () => {
    expect(monthTitle(mk({ flashes: 10, flashRate: 0.5 })).id).toBe('flash-king');
  });

  it('flash 5 次且占比 ≥30% → FLASH 狂魔', () => {
    expect(monthTitle(mk({ climbs: 16, flashes: 5, flashRate: 0.3125 })).id).toBe('flash-king');
  });

  it('flash 5 次但占比不足 → 不算 FLASH 狂魔', () => {
    expect(monthTitle(mk({ climbs: 40, flashes: 5, flashRate: 0.125 })).id).not.toBe('flash-king');
  });

  it('最难完攀 ≥ V7 → V 级攀登者', () => {
    expect(monthTitle(mk({ hardestSend: 7, flashes: 1 })).id).toBe('grade-hunter');
  });

  it('有 ≥10 次才完攀的钉子户 → 慢热玩家', () => {
    expect(monthTitle(mk({ grindiest: { grade: 5, attempts: 11, date: '2025-03-11' } })).id).toBe('slow-burn');
  });

  it('进场 ≥12 次 → 勤劳岩蜂(优先级高于线路收割机)', () => {
    expect(monthTitle(mk({ sessions: 12, climbs: 30, sendRate: 0.9 })).id).toBe('wall-bee');
  });

  it('高完攀率且线路够多 → 线路收割机', () => {
    expect(monthTitle(mk({ sessions: 5, climbs: 30, sends: 24, sendRate: 0.8 })).id).toBe('reaper');
  });

  it('线路很少 → 佛系玩家', () => {
    expect(monthTitle(mk({ climbs: 3, sessions: 2, sends: 1, sendRate: 0.33 })).id).toBe('chill');
  });

  it('都不满足 → 稳定输出', () => {
    expect(
      monthTitle(mk({ sessions: 5, climbs: 12, sends: 8, sendRate: 0.66, hardestSend: 4, flashes: 1 })).id,
    ).toBe('steady');
  });
});

function ses(climbs: Session['climbs']): Session {
  return { id: 's', date: '2025-03-14', startedAt: 0, endedAt: 1, climbs };
}

const climb = (grade: number, result: 'flash' | 'send' | 'project', attempts = 1) => ({
  id: `c${grade}-${result}-${attempts}`,
  sessionId: 's',
  grade,
  attempts,
  result,
  createdAt: 0,
});

describe('sessionTitle', () => {
  it('没有线路 → 沉睡的岩点', () => {
    expect(sessionTitle(ses([])).id).toBe('idle');
  });

  it('一半以上 flash 且 ≥3 次 → FLASH 狂魔', () => {
    expect(sessionTitle(ses([climb(2, 'flash'), climb(2, 'flash'), climb(3, 'flash'), climb(3, 'send', 3)])).id).toBe(
      'flash-king',
    );
  });

  it('最难 V8 → V 级攀登者', () => {
    expect(sessionTitle(ses([climb(8, 'send', 3), climb(3, 'flash')])).id).toBe('grade-hunter');
  });

  it('单次 15 条 → 勤劳岩蜂', () => {
    const many = Array.from({ length: 15 }, (_, i) => climb(2 + (i % 3), i % 2 ? 'send' : 'project', 2));
    expect(sessionTitle(ses(many)).id).toBe('wall-bee');
  });
});
