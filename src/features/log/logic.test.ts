import { describe, expect, it } from 'vitest';
import type { Climb, Session } from '@/types';
import {
  badgesUnlockedBySession,
  newlyUnlockedBadges,
  bumpAttempts,
  chooseResult,
  createDraft,
  createSyncLock,
  draftFromClimb,
  normalizeAttempts,
  sessionDuration,
  sessionQuip,
  sessionStats,
  toNewClimb,
} from './logic';

const climb = (over: Partial<Climb> = {}): Climb => ({
  id: 'c1', sessionId: 's1', grade: 3, attempts: 2, result: 'send', createdAt: 0, ...over,
});

const session = (climbs: Climb[]): Session => ({
  id: 's1', date: '2025-03-01', startedAt: 1000, endedAt: 61000, climbs,
});

describe('录入草稿:UI 层不产生非法组合', () => {
  it('选 FLASH 把尝试次数锁为 1', () => {
    const d = chooseResult(createDraft(3), 'flash');
    expect(d.attempts).toBe(1);
    expect(bumpAttempts(d, 1)).toBe(d);
  });

  it('选完攀时尝试次数自动 ≥2', () => {
    expect(chooseResult(createDraft(3), 'send').attempts).toBe(2);
    expect(normalizeAttempts('send', 1)).toBe(2);
  });

  it('完攀的减号不会降到 1', () => {
    const d = chooseResult(createDraft(3), 'send');
    expect(bumpAttempts(d, -1).attempts).toBe(2);
    expect(bumpAttempts(d, 2).attempts).toBe(4);
  });

  it('未完成允许 1 次,且下限 1', () => {
    const d = chooseResult(createDraft(3), 'project');
    expect(d.attempts).toBe(1);
    expect(bumpAttempts(d, -1).attempts).toBe(1);
    expect(bumpAttempts(d, 1).attempts).toBe(2);
  });

  it('未选结果不能提交', () => {
    expect(toNewClimb(createDraft(3))).toBeNull();
  });

  it('toNewClimb 带上 routeId,没挂线路时不写这个字段', () => {
    const base = { ...createDraft(5), result: 'send' as const, attempts: 2 };
    expect(toNewClimb({ ...base, routeId: 'r1' })?.routeId).toBe('r1');
    expect(toNewClimb(base)).not.toHaveProperty('routeId');
  });

  it('toNewClimb 修正非法数据并丢弃空字段', () => {
    const d = { ...createDraft(3), result: 'flash' as const, attempts: 7, name: '  黄线  ', note: '   ' };
    expect(toNewClimb(d)).toEqual({ grade: 3, result: 'flash', attempts: 1, name: '黄线' });
  });

  it('编辑非法历史数据时会被规范化', () => {
    const d = draftFromClimb(climb({ result: 'flash', attempts: 5 }));
    expect(d.attempts).toBe(1);
  });

  it('难度被夹在 0..12', () => {
    expect(toNewClimb({ ...createDraft(99), result: 'send', attempts: 2 })?.grade).toBe(12);
    expect(toNewClimb({ ...createDraft(-4), result: 'send', attempts: 2 })?.grade).toBe(0);
  });
});

describe('单次战绩统计', () => {
  const s = session([
    climb({ id: 'a', grade: 2, attempts: 1, result: 'flash' }),
    climb({ id: 'b', grade: 4, attempts: 3, result: 'send' }),
    climb({ id: 'c', grade: 5, attempts: 6, result: 'project' }),
  ]);

  it('条数/完攀/FLASH/尝试/最高难度', () => {
    const st = sessionStats(s);
    expect(st).toMatchObject({
      climbs: 3, sends: 2, flashes: 1, projects: 1, attempts: 10,
      hardestSend: 4, hardestFlash: 2,
    });
    expect(st.sendRate).toBeCloseTo(2 / 3);
    expect(st.gradeCounts).toEqual([
      { grade: 2, total: 1 },
      { grade: 4, total: 1 },
      { grade: 5, total: 1 },
    ]);
  });

  it('空场次不除零', () => {
    const st = sessionStats(session([]));
    expect(st.sendRate).toBe(0);
    expect(st.climbs).toBe(0);
    expect(sessionQuip(st)).toBeTruthy();
  });

  it('最高完攀包含 FLASH(flash 也是完攀)', () => {
    const st = sessionStats(session([climb({ grade: 7, attempts: 1, result: 'flash' })]));
    expect(st.hardestSend).toBe(7);
    expect(st.hardestFlash).toBe(7);
  });

  it('时长:已结束用 endedAt,进行中用 now', () => {
    expect(sessionDuration(s, 999999)).toBe(60000);
    expect(sessionDuration({ ...s, endedAt: undefined }, 5000)).toBe(4000);
    expect(sessionDuration(null, 5000)).toBe(0);
  });

  it('徽章前后对比:识别本场解锁的徽章', () => {
    const unlocked = badgesUnlockedBySession([s], 's1');
    expect(unlocked.map((b) => b.def.id)).toContain('first-send');
    expect(unlocked.every((b) => b.unlocked)).toBe(true);
    // 本场线路清空后,first-send 不再因为这场解锁
    expect(badgesUnlockedBySession([{ ...s, climbs: [] }], 's1')).toEqual([]);
  });

  describe('newlyUnlockedBadges(单次变更前后的差集)', () => {
    const base = (climbs: ReturnType<typeof climb>[]) => ({ ...s, climbs });

    it('第一条完攀 -> 解锁「初次登场」', () => {
      const before = [base([])];
      const after = [base([climb({ grade: 2, attempts: 3, result: 'send' })])];
      expect(newlyUnlockedBadges(before, after).map((b) => b.def.id)).toContain('first-send');
    });

    it('已经解锁过的不会再弹', () => {
      const had = [base([climb({ grade: 2, attempts: 3, result: 'send' })])];
      const more = [base([climb({ grade: 2, attempts: 3, result: 'send' }), climb({ grade: 1, attempts: 2, result: 'send' })])];
      expect(newlyUnlockedBadges(had, more).map((b) => b.def.id)).not.toContain('first-send');
    });

    it('记录未完成的线路不触发完攀类徽章', () => {
      const after = [base([climb({ grade: 4, attempts: 5, result: 'project' })])];
      expect(newlyUnlockedBadges([base([])], after)).toEqual([]);
    });

    it('同时解锁多枚时按档位从高到低排序', () => {
      const after = [base([climb({ grade: 7, attempts: 1, result: 'flash' })])];
      const out = newlyUnlockedBadges([base([])], after);
      const rank = { epic: 0, rare: 1, common: 2 } as const;
      expect(out.length).toBeGreaterThan(1);
      for (let i = 1; i < out.length; i++) {
        expect(rank[out[i - 1].def.tier]).toBeLessThanOrEqual(rank[out[i].def.tier]);
      }
      expect(out.every((b) => b.unlocked)).toBe(true);
    });

    it('前后数据相同 -> 没有新徽章', () => {
      const same = [base([climb({ grade: 3, attempts: 2, result: 'send' })])];
      expect(newlyUnlockedBadges(same, same)).toEqual([]);
    });
  });
});


describe('draftFromClimb(编辑用)', () => {
  it('保留 routeId 与其余字段', () => {
    const d = draftFromClimb(climb({ routeId: 'r-1', name: '红 3 号', holdColor: 'red', note: '起步难' }));
    expect(d).toMatchObject({ routeId: 'r-1', name: '红 3 号', holdColor: 'red', note: '起步难', grade: 3 });
  });
  it('没有 routeId 时草稿里是 undefined', () => {
    expect(draftFromClimb(climb()).routeId).toBeUndefined();
  });
});

describe('createSyncLock(同一帧防重)', () => {
  it('同一任务里只有第一次能进', () => {
    const lock = createSyncLock();
    expect(lock.enter()).toBe(true);
    expect(lock.enter()).toBe(false);
    expect(lock.enter()).toBe(false);
  });

  it('releaseAfterTask 之后(微任务)才重新可进', async () => {
    const lock = createSyncLock();
    lock.enter();
    lock.releaseAfterTask();
    expect(lock.enter()).toBe(false); // 同一个任务里仍然锁着
    await Promise.resolve();
    expect(lock.enter()).toBe(true);
  });

  it('release 立即释放(提交失败时用)', () => {
    const lock = createSyncLock();
    lock.enter();
    lock.release();
    expect(lock.enter()).toBe(true);
  });
});
