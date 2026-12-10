import { beforeEach, describe, expect, it } from 'vitest';
import type { Climb } from '@/types';

// node 环境没有 localStorage,给 zustand persist 提供内存实现
const mem = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

import { useStore } from '@/store';
import { gymFeelStats } from '@/lib/insights';
import {
  changeEditorGrade,
  chooseResult,
  createClimbEditorState,
  toClimbEditPatch,
  toggleEditorFeel,
} from './logic';

const makeClimb = (over: Partial<Climb> = {}): Climb => ({
  id: 'c1',
  sessionId: 's1',
  grade: 4,
  attempts: 3,
  result: 'send',
  createdAt: 1000,
  ...over,
});

describe('改难度后体感状态转移(纯逻辑)', () => {
  it('原本有 feel,改难度后清空 feel 并置 feelClearedByGrade = true', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard' }));
    expect(s0.feel).toBe('hard');
    expect(s0.feelClearedByGrade).toBe(false);

    const s1 = changeEditorGrade(s0, 6);
    expect(s1.draft.grade).toBe(6);
    expect(s1.feel).toBeNull();
    expect(s1.feelClearedByGrade).toBe(true);
    expect(toClimbEditPatch(s1)).toMatchObject({ grade: 6, feel: undefined });
  });

  it('改难度清空后,同一次编辑允许立即重新选中新难度下的体感,且提示自动消失', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard' }));
    const s1 = changeEditorGrade(s0, 6);
    expect(s1.feel).toBeNull();
    expect(s1.feelClearedByGrade).toBe(true);

    const s2 = toggleEditorFeel(s1, 'soft');
    expect(s2.draft.grade).toBe(6);
    expect(s2.feel).toBe('soft');
    expect(s2.feelClearedByGrade).toBe(false);
    expect(toClimbEditPatch(s2)).toMatchObject({ grade: 6, feel: 'soft' });
  });

  it('重选体感后再次改难度,新体感同样会被清空并重新提示', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard' }));
    const s1 = changeEditorGrade(s0, 6);
    const s2 = toggleEditorFeel(s1, 'soft');
    const s3 = changeEditorGrade(s2, 7);
    expect(s3.draft.grade).toBe(7);
    expect(s3.feel).toBeNull();
    expect(s3.feelClearedByGrade).toBe(true);
  });

  it('连续改多次难度(V4 → V5 → V6)时,已清空提示保持显示不闪烁消失', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'fair' }));
    const s1 = changeEditorGrade(s0, 5);
    const s2 = changeEditorGrade(s1, 6);
    expect(s2.draft.grade).toBe(6);
    expect(s2.feel).toBeNull();
    expect(s2.feelClearedByGrade).toBe(true);
  });

  it('改难度后再改回原难度(V4 → V6 → V4),已清空的 feel 不会凭空恢复', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard' }));
    const s1 = changeEditorGrade(s0, 6);
    const s2 = changeEditorGrade(s1, 4);
    expect(s2.draft.grade).toBe(4);
    expect(s2.feel).toBeNull();
    expect(s2.feelClearedByGrade).toBe(true);
  });

  it('重复点击当前相同难度(V4 → V4)不清空 feel 也不弹提示', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard' }));
    const s1 = changeEditorGrade(s0, 4);
    expect(s1).toBe(s0);
    expect(s1.feel).toBe('hard');
    expect(s1.feelClearedByGrade).toBe(false);
  });

  it('原本 feel === null(未标体感),改难度时不显示「已清空」提示', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: undefined }));
    expect(s0.feel).toBeNull();
    const s1 = changeEditorGrade(s0, 6);
    expect(s1.draft.grade).toBe(6);
    expect(s1.feel).toBeNull();
    expect(s1.feelClearedByGrade).toBe(false);
  });

  it('用户先手动取消体感再改难度,不弹「已清空」提示', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'soft' }));
    const s1 = toggleEditorFeel(s0, 'soft');
    expect(s1.feel).toBeNull();
    expect(s1.feelClearedByGrade).toBe(false);

    const s2 = changeEditorGrade(s1, 5);
    expect(s2.feel).toBeNull();
    expect(s2.feelClearedByGrade).toBe(false);
  });

  it('不改难度只改 attempts / result / name / note / holdColor,保留原有 feel', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 4, feel: 'hard', attempts: 3, result: 'send' }));
    const s1 = {
      ...s0,
      draft: {
        ...chooseResult(s0.draft, 'flash'),
        name: '黑 7',
        note: '左脚换稳',
        holdColor: 'black' as const,
      },
    };
    const patch = toClimbEditPatch(s1);
    expect(patch).toEqual({
      grade: 4,
      result: 'flash',
      attempts: 1,
      name: '黑 7',
      note: '左脚换稳',
      holdColor: 'black',
      feel: 'hard',
    });
  });

  it('越界难度被 clamp 后等于当前难度时视为无变更', () => {
    const s0 = createClimbEditorState(makeClimb({ grade: 12, feel: 'hard' }));
    const s1 = changeEditorGrade(s0, 99);
    expect(s1).toBe(s0);
    expect(s1.feel).toBe('hard');
    expect(s1.feelClearedByGrade).toBe(false);
  });
});

describe('集成验证:useStore.updateClimb + gymFeelStats', () => {
  const S = () => useStore.getState();

  beforeEach(() => {
    S().clearAll();
  });

  it('V4 标了偏硬 → 改为 V6 直接保存:落库 feel === undefined 且不再污染岩馆体感统计', () => {
    const sid = S().startSession({ gym: '岩时' });
    const created = S().addClimb(sid, { grade: 4, attempts: 3, result: 'send', feel: 'hard' });

    // 修改前岩馆体感里计入 1 条偏硬
    expect(gymFeelStats(S().sessions)[0]).toMatchObject({
      gym: '岩时',
      labeled: 1,
      hard: 1,
      soft: 0,
      fair: 0,
    });

    // 通过编辑态改难度 V4 → V6 并直接保存
    const edited = changeEditorGrade(createClimbEditorState(created), 6);
    const patch = toClimbEditPatch(edited);
    expect(patch).not.toBeNull();
    S().updateClimb(sid, created.id, patch!);

    const saved = S().sessions[0].climbs[0];
    expect(saved.grade).toBe(6);
    expect(saved.feel).toBeUndefined();
    expect('feel' in saved).toBe(false);

    // 旧体感不再污染 gymFeelStats
    expect(gymFeelStats(S().sessions)[0]).toMatchObject({
      gym: '岩时',
      unlabeled: 1,
      labeled: 0,
      hard: 0,
      soft: 0,
      fair: 0,
    });
  });

  it('V4 标了偏硬 → 改为 V6 并同次重选偏软保存:落库为偏软且统计同步更新', () => {
    const sid = S().startSession({ gym: '岩时' });
    const created = S().addClimb(sid, { grade: 4, attempts: 3, result: 'send', feel: 'hard' });

    const s1 = changeEditorGrade(createClimbEditorState(created), 6);
    const s2 = toggleEditorFeel(s1, 'soft');
    S().updateClimb(sid, created.id, toClimbEditPatch(s2)!);

    const saved = S().sessions[0].climbs[0];
    expect(saved.grade).toBe(6);
    expect(saved.feel).toBe('soft');
    expect(gymFeelStats(S().sessions)[0]).toMatchObject({
      gym: '岩时',
      labeled: 1,
      soft: 1,
      hard: 0,
      fair: 0,
    });
  });

  it('只改备注不改难度:原有 feel 落库保留,岩馆体感统计不受影响', () => {
    const sid = S().startSession({ gym: '岩时' });
    const created = S().addClimb(sid, { grade: 4, attempts: 3, result: 'send', feel: 'hard' });

    const s0 = createClimbEditorState(created);
    const s1 = { ...s0, draft: { ...s0.draft, note: '顶格手点湿滑' } };
    S().updateClimb(sid, created.id, toClimbEditPatch(s1)!);

    const saved = S().sessions[0].climbs[0];
    expect(saved.grade).toBe(4);
    expect(saved.note).toBe('顶格手点湿滑');
    expect(saved.feel).toBe('hard');
    expect(gymFeelStats(S().sessions)[0]).toMatchObject({
      gym: '岩时',
      labeled: 1,
      hard: 1,
    });
  });
});
