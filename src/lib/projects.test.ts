import { describe, expect, it } from 'vitest';
import type { Route, RouteSet, Session } from '@/types';
import { activeProjectsForGym, deriveProjects, projectsSentInSession } from './projects';

function mkSession(id: string, date: string, gym: string, climbs: Session['climbs']): Session {
  const ts = Date.parse(`${date}T19:00:00Z`);
  return { id, date, gym, startedAt: ts, endedAt: ts + 3600_000, climbs };
}

describe('projects 项目线引擎（手动标星）', () => {
  it('未标星的普通 project 不会自动成为项目线', () => {
    const sessions = [
      mkSession('s1', '2026-12-01', '香蕉攀岩 后海汇店', [
        { id: 'c1', sessionId: 's1', grade: 5, attempts: 4, result: 'project', createdAt: 1000 },
      ]),
    ];
    const { active, sent } = deriveProjects(sessions);
    expect(active).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it('手动标星后进入在磨列表，跨场次通过 projectKey 聚合，送掉后转入已送列表', () => {
    const sessions = [
      mkSession('s1', '2026-12-01', '岩时', [
        {
          id: 'c1', sessionId: 's1', grade: 5, attempts: 4, result: 'project',
          name: '黄点屋檐', holdColor: 'yellow', starred: true, projectKey: 'c1', createdAt: 1000,
        },
      ]),
      mkSession('s2', '2026-12-05', '岩时攀岩馆', [
        {
          id: 'c2', sessionId: 's2', grade: 5, attempts: 3, result: 'project',
          name: '黄点屋檐', holdColor: 'yellow', starred: true, projectKey: 'c1', createdAt: 2000,
        },
      ]),
    ];

    const step1 = deriveProjects(sessions);
    expect(step1.active).toHaveLength(1);
    expect(step1.active[0].title).toBe('黄点屋檐');
    expect(step1.active[0].sessionCount).toBe(2);
    expect(step1.active[0].totalAttempts).toBe(7);
    expect(activeProjectsForGym(step1.active, '岩时')).toHaveLength(1);
    expect(activeProjectsForGym(step1.active, '其他岩馆')).toHaveLength(0);

    // 第三场送掉这条项目线
    const withSend = [
      ...sessions,
      mkSession('s3', '2026-12-10', '岩时攀岩馆', [
        {
          id: 'c3', sessionId: 's3', grade: 5, attempts: 2, result: 'send',
          name: '黄点屋檐', holdColor: 'yellow', starred: false, projectKey: 'c1', createdAt: 3000,
        },
      ]),
    ];

    const step2 = deriveProjects(withSend);
    expect(step2.active).toHaveLength(0);
    expect(step2.sent).toHaveLength(1);
    expect(step2.sent[0].sessionCount).toBe(3);
    expect(step2.sent[0].totalAttempts).toBe(9);
    expect(step2.sent[0].sentDate).toBe('2026-12-10');
    expect(projectsSentInSession(withSend, 's3')).toHaveLength(1);
  });

  it('关联的换线批次拆线后（通过 routeId → routeSetId），未送掉的项目线自动归档退出活跃列表', () => {
    const routeSets: RouteSet[] = [
      { id: 'rs-live', gym: '岩时', wall: 'A 墙', setDate: '2026-11-20' },
      { id: 'rs-torn', gym: '岩时', wall: 'B 墙', setDate: '2026-11-01', teardownDate: '2026-12-05' },
    ];
    const routes: Route[] = [
      { id: 'r-live', routeSetId: 'rs-live', label: '蓝 8', grade: 4 },
      { id: 'r-torn', routeSetId: 'rs-torn', label: '红 12', grade: 5 },
    ];
    const sessions = [
      mkSession('s1', '2026-12-01', '岩时', [
        {
          id: 'c-live', sessionId: 's1', grade: 4, attempts: 3, result: 'project',
          name: '蓝 8', routeId: 'r-live', starred: true, projectKey: 'c-live', createdAt: 1000,
        },
        {
          id: 'c-torn', sessionId: 's1', grade: 5, attempts: 5, result: 'project',
          name: '红 12', routeId: 'r-torn', starred: true, projectKey: 'c-torn', createdAt: 2000,
        },
      ]),
    ];

    const { active, sent } = deriveProjects(sessions, routeSets, routes);
    expect(sent).toHaveLength(0);
    expect(active).toHaveLength(1);
    expect(active[0].key).toBe('c-live');
  });
});
