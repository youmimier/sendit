import { describe, expect, it } from 'vitest';
import type { Session } from '@/types';
import { buildGradePyramid, computeNextGoal } from './nextGoal';
import { deriveProjects } from './projects';

function mkSession(id: string, date: string, gym: string, grades: number[]): Session {
  const ts = Date.parse(`${date}T19:00:00Z`);
  return {
    id,
    date,
    gym,
    startedAt: ts,
    endedAt: ts + 3600_000,
    climbs: grades.map((g, i) => ({
      id: `${id}-${i}`,
      sessionId: id,
      grade: g,
      attempts: 2,
      result: 'send',
      createdAt: ts + i * 1000,
    })),
  };
}

describe('nextGoal 难度金字塔与进馆前目标引擎', () => {
  it('空数据返回安全空态', () => {
    const py = buildGradePyramid([]);
    expect(py.peakGrade).toBeNull();
    expect(py.tiers).toHaveLength(0);
    expect(computeNextGoal([], [])).toBeNull();
  });

  it('识别底座缺口并给出可解释的补底座建议', () => {
    const sessions = [
      mkSession('s1', '2026-12-01', '香蕉攀岩 后海汇店', [3, 3, 4, 4, 5, 5]), // V5 只有 2 条，差 2 条满 4
    ];
    const py = buildGradePyramid(sessions);
    expect(py.peakGrade).toBe(5);
    expect(py.targetGrade).toBe(6);
    expect(py.bottleneck).toEqual({ grade: 5, remaining: 2 });
    expect(py.summary).toContain('V6');
    expect(py.summary).toContain('2 条 V5');

    const goal = computeNextGoal(sessions, []);
    expect(goal?.headline).toContain('2 条 V5');
    expect(goal?.reason).toContain('V6');
  });

  it('底座全满时建议直接冲下一级，并结合在磨项目线', () => {
    const sessions: Session[] = [
      mkSession('s1', '2026-12-01', '香蕉攀岩 后海汇店', [
        5, 5, 5, 5, // V5: 4/4
        4, 4, 4, 4, 4, 4, 4, 4, // V4: 8/8
        3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, // V3: 12/12
      ]),
      {
        id: 's2',
        date: '2026-12-05',
        gym: '香蕉攀岩 后海汇店',
        startedAt: Date.parse('2026-12-05T19:00:00Z'),
        endedAt: Date.parse('2026-12-05T20:00:00Z'),
        climbs: [
          {
            id: 'p1', sessionId: 's2', grade: 6, attempts: 5, result: 'project',
            name: '黑标屋檐', starred: true, projectKey: 'p1', createdAt: 1000,
          },
        ],
      },
    ];

    const py = buildGradePyramid(sessions);
    expect(py.bottleneck).toBeNull();
    const { active } = deriveProjects(sessions);
    const goal = computeNextGoal(sessions, active, '香蕉攀岩 后海汇店');
    expect(goal?.headline).toContain('黑标屋檐');
    expect(goal?.headline).toContain('V6');
    expect(goal?.reason).toContain('已磨 1 场');
  });
});
