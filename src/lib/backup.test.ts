import { describe, it, expect } from 'vitest';
import {
  backupDestination, describeBackupStatus, describeImportDiff, describeLastBackup, detectBackupPlatform,
  hasImportDiff, previewImport, shouldRemindBackup, takeImportSnapshot, type ImportCurrent,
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


const sessions = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i}`, date: '2026-11-01', startedAt: i,
    climbs: [{ id: `c${i}`, sessionId: `s${i}`, grade: 3, attempts: 1, result: 'flash' as const, createdAt: i }],
  })) as Session[];

const clip = (id: string, sessionId: string): VideoClip => ({ id, sessionId, createdAt: 1, sizeBytes: 1, mime: 'video/mp4' });
const empty: ImportCurrent = { sessions: [], videos: [], routeSets: [], routes: [] };

describe('previewImport', () => {
  it('空库:全算新增,无丢弃,差异为真', () => {
    const p = previewImport(JSON.stringify({ version: 2, sessions: sessions(2) }), empty);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ backupSessions: 2, addedSessions: 2, addedClimbs: 2, droppedSessions: 0, droppedVideos: 0 });
    expect(hasImportDiff(p.summary)).toBe(true);
  });

  it('同一份数据再导入:只有替换,差异为 0(确认弹窗走简短文案)', () => {
    const current = { sessions: sessions(2), videos: [], routeSets: [], routes: [] };
    const p = previewImport(JSON.stringify({ version: 2, sessions: sessions(2) }), current);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ replacedSessions: 2, replacedClimbs: 2, addedSessions: 0, droppedSessions: 0 });
    expect(hasImportDiff(p.summary)).toBe(false);
  });

  it('本地多出来的攀岩/线路/视频都计入将被丢弃', () => {
    const current = { sessions: sessions(3), videos: [clip('v1', 's2'), clip('v2', 'gone')], routeSets: [], routes: [] };
    const p = previewImport(JSON.stringify({ version: 2, sessions: sessions(1) }), current);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedSessions: 2, droppedClimbs: 2, droppedVideos: 2 });
    expect(describeImportDiff(p.summary)).toContain('2 次攀岩');
    expect(describeImportDiff(p.summary)).toContain('2 段视频');
  });

  it('重复 session id:保留 startedAt 较新的,并统计重复数', () => {
    const dup = [
      { id: 'x', date: '2026-11-01', startedAt: 10, climbs: [{ id: 'a', sessionId: 'x', grade: 1, attempts: 1, result: 'flash', createdAt: 1 }] },
      { id: 'x', date: '2026-11-02', startedAt: 20, climbs: [{ id: 'b', sessionId: 'x', grade: 2, attempts: 1, result: 'flash', createdAt: 2 }] },
    ];
    const p = previewImport(JSON.stringify({ version: 2, sessions: dup }), empty);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary.duplicateSessions).toBe(1);
    expect(p.sessions).toHaveLength(1);
    expect(p.sessions[0].climbs[0].id).toBe('b');
  });

  it('version 大于 2 拒绝;缺失/1/2 与 v1 裸数组都放行', () => {
    const bad = previewImport(JSON.stringify({ version: 99, sessions: sessions(1) }), empty);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('更新 App');
    expect(previewImport(JSON.stringify({ sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify({ version: 1, sessions: sessions(1) }), empty).ok).toBe(true);
    expect(previewImport(JSON.stringify(sessions(1)), empty).ok).toBe(true);
  });

  it('坏 JSON / 找不到 sessions 给出可读错误', () => {
    const a = previewImport('not json', empty);
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.error).toContain('JSON');
    const b = previewImport(JSON.stringify({ sessions: [{ x: 1 }] }), empty);
    expect(b.ok).toBe(false);
  });
});

describe('takeImportSnapshot', () => {
  it('带上恢复所需的字段,且不复制数组内容(store 都是整数组替换)', () => {
    const current = { sessions: sessions(1), videos: [clip('v', 's0')], routeSets: [], routes: [], activeSessionId: 's0', lastGrade: 3 };
    const snap = takeImportSnapshot(current);
    expect(snap.sessions).toBe(current.sessions);
    expect(snap.videos).toBe(current.videos);
    expect(snap.activeSessionId).toBe('s0');
    expect(snap.lastGrade).toBe(3);
  });
});


describe('换线日历差异(C)', () => {
  const rs = (id: string) => ({ id, gym: '岩时', setDate: '2026-12-01' });
  const route = (id: string, setId: string) => ({ id, routeSetId: setId, label: `线 ${id}`, grade: 3 });
  const current = {
    sessions: [],
    videos: [],
    routeSets: [rs('set-a'), rs('set-b')] as never,
    routes: [route('r-a', 'set-a'), route('r-b', 'set-b')] as never,
  };

  it('备份里没有 routeSets:本机换线/线路全部计入将被清空,弹窗明确写出来', () => {
    const p = previewImport(JSON.stringify({ version: 2, sessions: [] }), current as ImportCurrent);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.summary).toMatchObject({ droppedRouteSets: 2, droppedRoutes: 2, hasRouteSets: false });
    const text = describeImportDiff(p.summary);
    expect(text).toContain('备份里没有换线日历');
    expect(text).toContain('2 个换线、2 条线路会被清空');
    expect(hasImportDiff(p.summary)).toBe(true);
  });

  it('备份里只有一部分换线:只算文件里没有的那些', () => {
    const payload = { version: 2, sessions: [], routeSets: [rs('set-a')], routes: [route('r-a', 'set-a')] };
    const p = previewImport(JSON.stringify(payload), current as ImportCurrent);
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
