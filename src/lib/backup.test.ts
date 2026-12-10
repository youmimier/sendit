import { describe, it, expect } from 'vitest';
import {
  BACKUP_MAX_VERSION,
  backupDestination, describeBackupStatus, describeImportDiff, describeLastBackup, detectBackupPlatform,
  emptyTombstones, hasImportDiff, importDiffLines, previewImport, shouldRemindBackup, takeImportSnapshot,
  type ImportCurrent,
} from './backup';
import type { Session, VideoClip } from '@/types';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 5);
const at = (climbs: number, isDemo = false) => ({ climbs, isDemo, now });

describe('shouldRemindBackup', () => {
  it('线路不足 20 条不提醒', () => {
    expect(shouldRemindBackup(at(19), {})).toBe(false);
  });
  it('演示数据不提醒', () => {
    expect(shouldRemindBackup(at(100, true), {})).toBe(false);
  });
  it('满 20 条且从没备份过 → 提醒', () => {
    expect(shouldRemindBackup(at(20), {})).toBe(true);
  });
  it('点过"之后再说"7 天内不提醒,过后再提醒', () => {
    expect(shouldRemindBackup(at(30), { dismissedAt: now - 3 * DAY })).toBe(false);
    expect(shouldRemindBackup(at(30), { dismissedAt: now - 8 * DAY })).toBe(true);
  });
  it('刚备份过且新增不多 → 不提醒', () => {
    expect(shouldRemindBackup(at(30), { lastExportAt: now - 2 * DAY, lastExportClimbs: 25 })).toBe(false);
  });
  it('备份后新增满 20 条 → 提醒', () => {
    expect(shouldRemindBackup(at(50), { lastExportAt: now - 2 * DAY, lastExportClimbs: 30 })).toBe(true);
  });
  it('备份超过 30 天 → 提醒', () => {
    expect(shouldRemindBackup(at(30), { lastExportAt: now - 31 * DAY, lastExportClimbs: 30 })).toBe(true);
  });
});

describe('describeLastBackup', () => {
  it('没备份过为 null', () => expect(describeLastBackup({}, now)).toBeNull());
  it('当天与天数', () => {
    expect(describeLastBackup({ lastExportAt: now - 1000 }, now)).toBe('今天');
    expect(describeLastBackup({ lastExportAt: now - 5 * DAY }, now)).toBe('5 天前');
  });
});


const sessions = (n: number, startIdx = 0) =>
  Array.from({ length: n }, (_, j) => {
    const i = startIdx + j;
    return {
      id: `s${i}`, date: '2026-11-01', startedAt: 1000 + i, updatedAt: 1000 + i,
      climbs: [{ id: `c${i}`, sessionId: `s${i}`, grade: 3, attempts: 1, result: 'flash' as const, createdAt: 1000 + i, updatedAt: 1000 + i }],
    };
  }) as Session[];

const clip = (id: string, sessionId: string, updatedAt = 1000): VideoClip => ({
  id, sessionId, createdAt: 1000, updatedAt, sizeBytes: 1, mime: 'video/mp4',
});
const empty: ImportCurrent = { sessions: [], videos: [], routeSets: [], routes: [] };

describe('previewImport — 基础与模式切换', () => {
  it('BACKUP_MAX_VERSION 为 3', () => {
    expect(BACKUP_MAX_VERSION).toBe(3);
  });

  it('空库:全算新增,无丢弃,差异为真', () => {
    const p = previewImport(JSON.stringify({ version: 3, sessions: sessions(2) }), empty);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.mode).toBe('merge');
    expect(p.summary).toMatchObject({
      mode: 'merge', backupSessions: 2, addedSessions: 2, addedClimbs: 2,
      droppedSessions: 0, droppedVideos: 0, backupVideosIgnored: 0,
    });
    expect(hasImportDiff(p.summary)).toBe(true);
  });

  it('同一份数据再导入:默认合并与显式覆盖均为 0 差异', () => {
    const current: ImportCurrent = { sessions: sessions(2), videos: [], routeSets: [], routes: [] };
    const pMerge = previewImport(JSON.stringify({ version: 3, sessions: sessions(2) }), current);
    expect(pMerge.ok).toBe(true);
    if (!pMerge.ok) return;
    expect(pMerge.summary).toMatchObject({ replacedSessions: 0, addedSessions: 0, droppedSessions: 0 });
    expect(hasImportDiff(pMerge.summary)).toBe(false);

    const pReplace = previewImport(JSON.stringify({ version: 2, sessions: sessions(2) }), current, { mode: 'replace' });
    expect(pReplace.ok).toBe(true);
    if (!pReplace.ok) return;
    expect(pReplace.summary).toMatchObject({ replacedSessions: 2, replacedClimbs: 2, addedSessions: 0, droppedSessions: 0 });
    expect(hasImportDiff(pReplace.summary)).toBe(false);
  });

  it('覆盖模式:本地多出来的攀岩/线路/视频都计入将被丢弃', () => {
    const current: ImportCurrent = { sessions: sessions(3), videos: [clip('v1', 's2'), clip('v2', 'gone')], routeSets: [], routes: [] };
    const p = previewImport(JSON.stringify({ version: 2, sessions: sessions(1) }), current, { mode: 'replace' });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedSessions: 2, droppedClimbs: 2, droppedVideos: 2 });
    expect(describeImportDiff(p.summary)).toContain('2 次攀岩');
    expect(describeImportDiff(p.summary)).toContain('2 段视频');
  });

  it('坏 JSON / 找不到 sessions 给出可读错误', () => {
    const a = previewImport('not json', empty);
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.error).toContain('JSON');
    const b = previewImport(JSON.stringify({ sessions: [{ x: 1 }] }), empty);
    expect(b.ok).toBe(false);
  });
});

describe('V5.1 版本校验闸门', () => {
  it('version > 3 拒绝导入并提示先更新 App', () => {
    for (const v of [4, 99]) {
      const bad = previewImport(JSON.stringify({ version: v, sessions: sessions(1) }), empty);
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.error).toContain('更新 App');
    }
  });

  it('非有限正整数或类型错误的 version 全部拒绝并给清晰中文报错', () => {
    for (const badVersion of [0, -1, -99, 1.5, '2', 'abc', null, true, {}]) {
      const res = previewImport(JSON.stringify({ version: badVersion, sessions: sessions(1) }), empty);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain('版本号无效');
    }
  });

  it('向下兼容:缺失 version / version 1 / 2 / 3 与 v1 裸数组都放行', () => {
    expect(previewImport(JSON.stringify({ sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify({ version: 1, sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify({ version: 2, sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify({ version: 3, sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify(sessions(1)), empty).ok).toBe(true);
  });
});

describe('V5.1 重复 ID 严格拒收', () => {
  it('重复 session id 直接拒收并报出冲突类型', () => {
    const dup = [
      { id: 's-dup', date: '2026-11-01', startedAt: 10, climbs: [{ id: 'c1', sessionId: 's-dup', grade: 1, attempts: 1, result: 'flash', createdAt: 1 }] },
      { id: 's-dup', date: '2026-11-02', startedAt: 20, climbs: [{ id: 'c2', sessionId: 's-dup', grade: 2, attempts: 1, result: 'flash', createdAt: 2 }] },
    ];
    const p = previewImport(JSON.stringify({ version: 3, sessions: dup }), empty);
    expect(p.ok).toBe(false);
    if (!p.ok) {
      expect(p.error).toContain('攀岩记录');
      expect(p.error).toContain('s-dup');
    }
  });

  it('重复 climb id(同场次内或跨场次)直接拒收', () => {
    const sameSess = [{
      id: 's1', date: '2026-11-01', startedAt: 10, climbs: [
        { id: 'c-dup', sessionId: 's1', grade: 1, attempts: 1, result: 'flash', createdAt: 1 },
        { id: 'c-dup', sessionId: 's1', grade: 2, attempts: 1, result: 'flash', createdAt: 2 },
      ],
    }];
    const p1 = previewImport(JSON.stringify({ version: 3, sessions: sameSess }), empty);
    expect(p1.ok).toBe(false);
    if (!p1.ok) expect(p1.error).toContain('线路记录');

    const crossSess = [
      { id: 's1', date: '2026-11-01', startedAt: 10, climbs: [{ id: 'c-x', sessionId: 's1', grade: 1, attempts: 1, result: 'flash', createdAt: 1 }] },
      { id: 's2', date: '2026-11-02', startedAt: 20, climbs: [{ id: 'c-x', sessionId: 's2', grade: 2, attempts: 1, result: 'flash', createdAt: 2 }] },
    ];
    const p2 = previewImport(JSON.stringify({ version: 3, sessions: crossSess }), empty);
    expect(p2.ok).toBe(false);
    if (!p2.ok) expect(p2.error).toContain('c-x');
  });

  it('重复 routeSet id 直接拒收', () => {
    const p = previewImport(JSON.stringify({
      version: 3, sessions: [],
      routeSets: [
        { id: 'rs-dup', gym: '岩时', setDate: '2026-12-01' },
        { id: 'rs-dup', gym: '香蕉', setDate: '2026-12-02' },
      ],
    }), empty);
    expect(p.ok).toBe(false);
    if (!p.ok) {
      expect(p.error).toContain('换线批次');
      expect(p.error).toContain('rs-dup');
    }
  });

  it('重复 route id 直接拒收', () => {
    const p = previewImport(JSON.stringify({
      version: 3, sessions: [],
      routeSets: [{ id: 'rs1', gym: '岩时', setDate: '2026-12-01' }],
      routes: [
        { id: 'r-dup', routeSetId: 'rs1', label: '红 1', grade: 3 },
        { id: 'r-dup', routeSetId: 'rs1', label: '蓝 2', grade: 4 },
      ],
    }), empty);
    expect(p.ok).toBe(false);
    if (!p.ok) {
      expect(p.error).toContain('换线线路');
      expect(p.error).toContain('r-dup');
    }
  });
});

describe('V5.1 默认合并导入、冲突裁决与墓碑', () => {
  it('防丢核心场景:本地 28 次攀岩导入旧 27 次备份 → 结果保持 28 次且视频不丢', () => {
    const local28 = sessions(28);
    const old27 = sessions(27);
    const current: ImportCurrent = {
      sessions: local28,
      videos: [clip('v27', 's27')],
      routeSets: [],
      routes: [],
    };
    const p = previewImport(JSON.stringify({ version: 2, sessions: old27 }), current);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.sessions).toHaveLength(28);
    expect(p.sessions.some((s) => s.id === 's27')).toBe(true);
    expect(p.summary).toMatchObject({
      mode: 'merge',
      backupSessions: 27,
      addedSessions: 0,
      keptLocalSessions: 1,
      droppedSessions: 0,
      droppedVideos: 0,
    });
    expect(describeImportDiff(p.summary)).toContain('会保留');
  });

  it('同 id Session 合并:较新 updatedAt 胜出，内部 climbs 也按 id 合并并各自取较新', () => {
    const localSession: Session = {
      id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 300, gym: '本地新馆名',
      climbs: [
        { id: 'c-shared', sessionId: 's1', grade: 3, attempts: 1, result: 'flash', createdAt: 101, updatedAt: 200 },
        { id: 'c-local', sessionId: 's1', grade: 4, attempts: 2, result: 'send', createdAt: 102, updatedAt: 250 },
      ],
    };
    const backupSession: Session = {
      id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 250, gym: '旧馆名',
      climbs: [
        { id: 'c-shared', sessionId: 's1', grade: 6, attempts: 2, result: 'send', createdAt: 101, updatedAt: 400 },
        { id: 'c-backup', sessionId: 's1', grade: 5, attempts: 1, result: 'flash', createdAt: 103, updatedAt: 350 },
      ],
    };
    const p = previewImport(
      JSON.stringify({ version: 3, sessions: [backupSession] }),
      { sessions: [localSession], videos: [], routeSets: [], routes: [] },
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.sessions).toHaveLength(1);
    const merged = p.sessions[0];
    expect(merged.gym).toBe('本地新馆名'); // local session updatedAt(300) > backup(250)
    expect(merged.climbs.map((c) => c.id)).toEqual(['c-shared', 'c-local', 'c-backup']);
    expect(merged.climbs.find((c) => c.id === 'c-shared')?.grade).toBe(6); // backup climb updatedAt(400) > local(200)
    expect(p.summary).toMatchObject({ replacedSessions: 1, replacedClimbs: 1, addedClimbs: 1, keptLocalClimbs: 1 });
  });

  it('墓碑胜出:本地墓碑抑制旧备份中的已删记录;备份墓碑删除本地较旧记录', () => {
    // 1. 本地已删 s1(deletedAt=500)，导入旧备份 s1(updatedAt=200) → 不复活
    const tomb = emptyTombstones();
    tomb.sessions.s1 = 500;
    const oldBackup: Session = { id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 200, climbs: [] };
    const p1 = previewImport(
      JSON.stringify({ version: 3, sessions: [oldBackup] }),
      { sessions: [], videos: [], routeSets: [], routes: [], tombstones: tomb },
    );
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    expect(p1.sessions).toHaveLength(0);
    expect(p1.tombstones.sessions.s1).toBe(500);

    // 2. 备份带更新墓碑 deletedAt=600，删除本地较旧 s2(updatedAt=300) 及其视频
    const localS2: Session = { id: 's2', date: '2026-12-02', startedAt: 200, updatedAt: 300, climbs: [] };
    const backupTomb = emptyTombstones();
    backupTomb.sessions.s2 = 600;
    const p2 = previewImport(
      JSON.stringify({ version: 3, sessions: [], tombstones: backupTomb }),
      { sessions: [localS2], videos: [clip('v-s2', 's2', 300)], routeSets: [], routes: [] },
    );
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    expect(p2.sessions).toHaveLength(0);
    expect(p2.summary).toMatchObject({ droppedSessions: 1, droppedVideos: 1 });
    expect(p2.tombstones.sessions.s2).toBe(600);
  });

  it('墓碑恢复:若对方 updatedAt > deletedAt 则恢复记录并清除过时墓碑', () => {
    const tomb = emptyTombstones();
    tomb.sessions.s1 = 500;
    tomb.climbs.c1 = 500;
    const revived: Session = {
      id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 700,
      climbs: [{ id: 'c1', sessionId: 's1', grade: 5, attempts: 1, result: 'flash', createdAt: 100, updatedAt: 700 }],
    };
    const p = previewImport(
      JSON.stringify({ version: 3, sessions: [revived] }),
      { sessions: [], videos: [], routeSets: [], routes: [], tombstones: tomb },
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.sessions).toHaveLength(1);
    expect(p.sessions[0].climbs.map((c) => c.id)).toEqual(['c1']);
    expect(p.tombstones.sessions.s1).toBeUndefined();
    expect(p.tombstones.climbs.c1).toBeUndefined();
  });

  it('backupVideosIgnored 与 droppedVideos 均明确计数并写入 importDiffLines', () => {
    const current: ImportCurrent = {
      sessions: sessions(1),
      videos: [clip('v-keep', 's0'), clip('v-orphan', 'no-such-session')],
      routeSets: [],
      routes: [],
    };
    const payload = {
      version: 3,
      sessions: sessions(2),
      videos: [clip('v-keep', 's0'), clip('v-remote-1', 's1'), clip('v-remote-2', 's1')],
    };
    const p = previewImport(JSON.stringify(payload), current);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary.droppedVideos).toBe(1); // v-orphan
    expect(p.summary.backupVideosIgnored).toBe(2); // v-remote-1, v-remote-2 (v-keep 已在本机保留)
    const lines = importDiffLines(p.summary).map((l) => l.text).join('');
    expect(lines).toContain('1 段视频的记录会失去归属');
    expect(lines).toContain('2 段视频元数据');
  });

  it('老数据无 updatedAt 时按 endedAt ?? startedAt / createdAt 兜底比较', () => {
    const localOld: Session = {
      id: 's1', date: '2026-12-01', startedAt: 100, endedAt: 500, gym: '本地结束晚',
      climbs: [{ id: 'c1', sessionId: 's1', grade: 4, attempts: 1, result: 'flash', createdAt: 400 }],
    };
    const backupOld: Session = {
      id: 's1', date: '2026-12-01', startedAt: 100, endedAt: 300, gym: '备份结束早',
      climbs: [{ id: 'c1', sessionId: 's1', grade: 6, attempts: 2, result: 'send', createdAt: 450 }],
    };
    const p = previewImport(
      JSON.stringify({ version: 2, sessions: [backupOld] }),
      { sessions: [localOld], videos: [], routeSets: [], routes: [] },
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.sessions[0].gym).toBe('本地结束晚'); // endedAt 500 > 300
    expect(p.sessions[0].climbs[0].grade).toBe(6); // climb createdAt 450 > 400
  });

  it('带内联 deletedAt 的条目不进入活跃数组，且作为墓碑抑制较旧本地记录', () => {
    const localS: Session = { id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 200, climbs: [] };
    const inlineDeleted: Session = { id: 's1', date: '2026-12-01', startedAt: 100, updatedAt: 200, deletedAt: 500, climbs: [] };
    const p = previewImport(
      JSON.stringify({ version: 3, sessions: [inlineDeleted] }),
      { sessions: [localS], videos: [], routeSets: [], routes: [] },
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.sessions).toHaveLength(0);
    expect(p.tombstones.sessions.s1).toBe(500);
  });

  it('换线批次与线路合并:较新 updatedAt 胜出，墓碑删除批次时级联清掉其下线路', () => {
    const localSets = [{ id: 'rs1', gym: '旧馆名', setDate: '2026-12-01', updatedAt: 100 }, { id: 'rs2', gym: '待删', setDate: '2026-12-02', updatedAt: 100 }];
    const localRoutes = [
      { id: 'r1', routeSetId: 'rs1', label: '红 1', grade: 3, updatedAt: 100 },
      { id: 'r2', routeSetId: 'rs2', label: '蓝 1', grade: 4, updatedAt: 100 },
    ];
    const tomb = emptyTombstones();
    tomb.routeSets.rs2 = 500;
    const payload = {
      version: 3, sessions: [],
      routeSets: [{ id: 'rs1', gym: '新馆名', setDate: '2026-12-01', updatedAt: 300 }],
      routes: [{ id: 'r1', routeSetId: 'rs1', label: '红 1 改', grade: 5, updatedAt: 300 }],
      tombstones: tomb,
    };
    const p = previewImport(JSON.stringify(payload), { sessions: [], videos: [], routeSets: localSets, routes: localRoutes });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.routeSets.map((x) => x.id)).toEqual(['rs1']);
    expect(p.routeSets[0].gym).toBe('新馆名');
    expect(p.routes.map((x) => x.id)).toEqual(['r1']);
    expect(p.routes[0].grade).toBe(5);
    expect(p.summary).toMatchObject({ droppedRouteSets: 1, droppedRoutes: 1 });
  });
});

describe('takeImportSnapshot', () => {
  it('带上恢复所需的字段(含 tombstones),且不复制数组内容', () => {
    const tomb = emptyTombstones();
    tomb.sessions.s9 = 999;
    const current = { sessions: sessions(1), videos: [clip('v', 's0')], routeSets: [], routes: [], tombstones: tomb, activeSessionId: 's0', lastGrade: 3 };
    const snap = takeImportSnapshot(current);
    expect(snap.sessions).toBe(current.sessions);
    expect(snap.videos).toBe(current.videos);
    expect(snap.tombstones).toBe(tomb);
    expect(snap.activeSessionId).toBe('s0');
    expect(snap.lastGrade).toBe(3);
  });
});


describe('换线日历差异(C):覆盖与合并模式', () => {
  const rs = (id: string, updatedAt = 100) => ({ id, gym: '岩时', setDate: '2026-12-01', updatedAt });
  const route = (id: string, setId: string, updatedAt = 100) => ({ id, routeSetId: setId, label: `线 ${id}`, grade: 3, updatedAt });
  const current = {
    sessions: [],
    videos: [],
    routeSets: [rs('set-a'), rs('set-b')] as never,
    routes: [route('r-a', 'set-a'), route('r-b', 'set-b')] as never,
  };

  it('合并模式:备份里没有 routeSets 时保留本机换线日历，不清空', () => {
    const p = previewImport(JSON.stringify({ version: 2, sessions: [] }), current as ImportCurrent);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.routeSets).toHaveLength(2);
    expect(p.routes).toHaveLength(2);
    expect(p.summary).toMatchObject({ droppedRouteSets: 0, droppedRoutes: 0 });
  });

  it('覆盖模式:备份里没有 routeSets 时本机换线/线路全部计入将被清空,弹窗明确写出来', () => {
    const p = previewImport(JSON.stringify({ version: 2, sessions: [] }), current as ImportCurrent, { mode: 'replace' });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedRouteSets: 2, droppedRoutes: 2, hasRouteSets: false });
    const text = describeImportDiff(p.summary);
    expect(text).toContain('备份里没有换线日历');
    expect(text).toContain('2 个换线、2 条线路会被清空');
    expect(hasImportDiff(p.summary)).toBe(true);
  });

  it('覆盖模式:备份里只有一部分换线时只算文件里没有的那些', () => {
    const payload = { version: 2, sessions: [], routeSets: [rs('set-a')], routes: [route('r-a', 'set-a')] };
    const p = previewImport(JSON.stringify(payload), current as ImportCurrent, { mode: 'replace' });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedRouteSets: 1, droppedRoutes: 1, hasRouteSets: true });
    expect(describeImportDiff(p.summary)).toContain('备份里的换线日历不全');
  });

  it('备份里结构不对的换线/线路计数报出来,不默默丢', () => {
    const payload = {
      version: 2, sessions: [],
      routeSets: [rs('set-a'), { id: 'bad' }],
      routes: [route('r-a', 'set-a'), { id: 'bad-route' }, route('r-x', 'missing-set')],
    };
    const p = previewImport(JSON.stringify(payload), empty);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ invalidRouteSets: 1, invalidRoutes: 2, droppedRouteSets: 0, droppedRoutes: 0 });
    expect(describeImportDiff(p.summary)).toContain('结构不对');
  });

  it('备份与本地换线一致时,确认弹窗不出现清空警告', () => {
    const payload = { version: 2, sessions: [], routeSets: current.routeSets, routes: current.routes };
    const p = previewImport(JSON.stringify(payload), current as ImportCurrent);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedRouteSets: 0, droppedRoutes: 0 });
    expect(hasImportDiff(p.summary)).toBe(false);
    expect(describeImportDiff(p.summary)).not.toContain('清空');
  });
});

describe('备份去向与状态(A)', () => {
  it('平台识别:iOS / Android / 桌面,iPadOS 伪装成 Mac 时用触摸点补判', () => {
    expect(detectBackupPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).toBe('ios');
    expect(detectBackupPlatform('Mozilla/5.0 (Linux; Android 14)')).toBe('android');
    expect(detectBackupPlatform('Mozilla/5.0 (Windows NT 10.0)')).toBe('desktop');
    expect(detectBackupPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios');
    expect(detectBackupPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('desktop');
  });

  it('分平台文案都说明「下载目录不算备份」', () => {
    for (const p of ['ios', 'android', 'desktop'] as const) {
      const d = backupDestination(p);
      expect(d.title.length).toBeGreaterThan(0);
      expect(d.steps.length).toBeGreaterThan(0);
      expect(d.truth).toContain('不算备份');
    }
  });

  it('备份状态:没备份过 / 天数与新增条数', () => {
    const now = Date.UTC(2026, 11, 7);
    expect(describeBackupStatus({}, 10, now)).toContain('还没备份过');
    expect(describeBackupStatus({ lastExportAt: now - 3 * DAY, lastExportClimbs: 40 }, 47, now))
      .toBe('上次备份:3 天前 · 当时 40 条,之后新增 7 条');
    expect(describeBackupStatus({ lastExportAt: now - 1000, lastExportClimbs: 40 }, 40, now))
      .toBe('上次备份:今天 · 当时 40 条,没有新增');
    expect(describeBackupStatus({ lastExportAt: now - 5 * DAY, lastExportClimbs: 40 }, 30, now))
      .toContain('现在 30 条');
  });
});
