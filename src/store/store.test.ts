import { describe, it, expect, beforeEach } from 'vitest';

// node 环境没有 localStorage,给 persist 一个内存实现
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

import { useStore, normalizeClimb } from './index';
import { takeImportSnapshot } from '@/lib/backup';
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

describe('V2 增补:换线 / 线路 / 视频', () => {
  beforeEach(() => S().clearAll());

  const mkClip = (sessionId: string, id: string, climbId?: string) =>
    S().addVideo({ id, sessionId, climbId, sizeBytes: 1000, mime: 'video/mp4' });

  it('老数据兼容:v1 导出文件(无 routeSets/routes/videos)能导入,V2 集合为空', () => {
    const v1 = JSON.stringify({ app: 'sendit', version: 1, lastGrade: 3, sessions: generateDemoSessions(new Date(2025, 5, 15)) });
    expect(S().importJSON(v1)).toMatchObject({ ok: true });
    expect(S().routeSets).toEqual([]);
    expect(S().routes).toEqual([]);
    expect(S().sessions.length).toBeGreaterThan(10);
  });

  it('导出 version=3,含换线、线路与墓碑,但不含视频文件(只有元数据)', () => {
    const rs = S().addRouteSet({ gym: '岩时', wall: 'A墙', setDate: '2026-12-01' });
    S().addRoute({ routeSetId: rs.id, label: '红 12 号', grade: 4 });
    const out = JSON.parse(S().exportJSON());
    expect(out.version).toBe(3);
    expect(out.tombstones).toBeDefined();
    expect(out.routeSets).toHaveLength(1);
    expect(out.routes).toHaveLength(1);
    expect(Array.isArray(out.videos)).toBe(true);
  });

  it('导出再导入:换线与线路原样恢复', () => {
    const rs = S().addRouteSet({ gym: '岩时', setDate: '2026-12-01' });
    const r = S().addRoute({ routeSetId: rs.id, label: '蓝 3 号', grade: 3 });
    const sid = S().startSession();
    S().addClimb(sid, { grade: 3, attempts: 2, result: 'send', routeId: r.id });
    const json = S().exportJSON();
    S().clearAll();
    expect(S().importJSON(json)).toMatchObject({ ok: true });
    expect(S().routeSets).toHaveLength(1);
    expect(S().routes).toHaveLength(1);
    expect(S().sessions[0].climbs[0].routeId).toBe(r.id);
  });

  it('导入时丢弃悬空引用:Climb.routeId 指向不存在的线路 → 清掉;孤儿 Route 被丢', () => {
    const sid = S().startSession();
    S().addClimb(sid, { grade: 2, attempts: 2, result: 'send', routeId: 'ghost' });
    const data = JSON.parse(S().exportJSON());
    data.routes = [{ id: 'r-orphan', routeSetId: 'no-such-set', label: 'x', grade: 1 }];
    data.routeSets = [];
    S().clearAll();
    expect(S().importJSON(JSON.stringify(data))).toMatchObject({ ok: true });
    expect(S().routes).toEqual([]);
    expect(S().sessions[0].climbs[0].routeId).toBeUndefined();
  });

  it('removeRouteSet 级联:删线路,并清掉 Climb 上的 routeId', () => {
    const rs = S().addRouteSet({ gym: '岩时', setDate: '2026-12-01' });
    const r = S().addRoute({ routeSetId: rs.id, label: '黄 1 号', grade: 2 });
    const sid = S().startSession();
    S().addClimb(sid, { grade: 2, attempts: 1, result: 'flash', routeId: r.id });
    S().removeRouteSet(rs.id);
    expect(S().routeSets).toEqual([]);
    expect(S().routes).toEqual([]);
    expect(S().sessions[0].climbs[0].routeId).toBeUndefined();
    expect(S().sessions[0].climbs).toHaveLength(1); // 记录本身还在
  });

  it('removeRoute 只清自己的 routeId,不影响别的线路', () => {
    const rs = S().addRouteSet({ gym: '岩时', setDate: '2026-12-01' });
    const a = S().addRoute({ routeSetId: rs.id, label: 'A', grade: 1 });
    const b = S().addRoute({ routeSetId: rs.id, label: 'B', grade: 2 });
    const sid = S().startSession();
    S().addClimb(sid, { grade: 1, attempts: 1, result: 'flash', routeId: a.id });
    S().addClimb(sid, { grade: 2, attempts: 2, result: 'send', routeId: b.id });
    S().removeRoute(a.id);
    const [c1, c2] = S().sessions[0].climbs;
    expect(c1.routeId).toBeUndefined();
    expect(c2.routeId).toBe(b.id);
  });

  it('换线批次按上墙日期降序', () => {
    S().addRouteSet({ gym: 'g', setDate: '2026-10-01' });
    S().addRouteSet({ gym: 'g', setDate: '2026-12-01' });
    S().addRouteSet({ gym: 'g', setDate: '2026-11-01' });
    expect(S().routeSets.map((x) => x.setDate)).toEqual(['2026-12-01', '2026-11-01', '2026-10-01']);
  });

  it('removeSession 级联删除该次攀岩的视频元数据,别的不动', () => {
    const a = S().startSession(); S().endSession(a);
    const b = S().startSession();
    mkClip(a, 'v-a'); mkClip(b, 'v-b');
    S().removeSession(a);
    expect(S().videos.map((v) => v.id)).toEqual(['v-b']);
  });

  it('removeClimb 不删视频,只解除挂接', () => {
    const sid = S().startSession();
    const c = S().addClimb(sid, { grade: 3, attempts: 2, result: 'send' });
    mkClip(sid, 'v1', c.id);
    S().removeClimb(sid, c.id);
    expect(S().videos).toHaveLength(1);
    expect(S().videos[0].climbId).toBeUndefined();
  });

  it('同一设备恢复备份:本机视频元数据保留(所属攀岩还在);所属攀岩不在则丢弃', () => {
    const keep = S().startSession(); S().endSession(keep);
    mkClip(keep, 'v-keep');
    const json = S().exportJSON();
    mkClip('gone-session', 'v-orphan');
    expect(S().importJSON(json)).toMatchObject({ ok: true });
    expect(S().videos.map((v) => v.id)).toEqual(['v-keep']);
  });

  it('addVideo 同 id 覆盖而不是重复;按时间降序', () => {
    const sid = S().startSession();
    S().addVideo({ id: 'v1', sessionId: sid, sizeBytes: 1, mime: 'video/mp4', createdAt: 100 });
    S().addVideo({ id: 'v2', sessionId: sid, sizeBytes: 1, mime: 'video/mp4', createdAt: 200 });
    S().addVideo({ id: 'v1', sessionId: sid, sizeBytes: 9, mime: 'video/mp4', createdAt: 100 });
    expect(S().videos.map((v) => v.id)).toEqual(['v2', 'v1']);
    expect(S().videos.find((v) => v.id === 'v1')?.sizeBytes).toBe(9);
  });

  it('loadDemo / clearAll 会清空 V2 集合', () => {
    const rs = S().addRouteSet({ gym: 'g', setDate: '2026-12-01' });
    S().addRoute({ routeSetId: rs.id, label: 'x', grade: 1 });
    S().loadDemo();
    expect(S().routeSets).toEqual([]);
    expect(S().routes).toEqual([]);
    expect(S().videos).toEqual([]);
  });
});

describe('V2 存储:视频元数据不进 localStorage;写失败会广播', () => {
  beforeEach(() => S().clearAll());

  it('persist 的 localStorage 内容里不含 videos', () => {
    const sid = S().startSession();
    S().addVideo({ id: 'v1', sessionId: sid, sizeBytes: 1, mime: 'video/mp4', thumbDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(5000) });
    const raw = mem.get('sendit.v1') ?? '';
    expect(raw).not.toContain('thumbDataUrl');
    expect(raw).not.toContain('"videos"');
    expect(JSON.parse(raw).state.sessions).toHaveLength(1);
  });

  it('导出的备份里 videos 去掉封面,但保留元数据', () => {
    const sid = S().startSession();
    S().addVideo({ id: 'v1', sessionId: sid, sizeBytes: 123, mime: 'video/mp4', thumbDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(5000) });
    const out = JSON.parse(S().exportJSON());
    expect(out.videos).toHaveLength(1);
    expect(out.videos[0].sizeBytes).toBe(123);
    expect(out.videos[0]).not.toHaveProperty('thumbDataUrl');
    expect(S().videos[0].thumbDataUrl).toBeTruthy(); // 内存里的没被动
  });

  it('localStorage 写满(QuotaExceededError)不抛,并广播 storage-error', () => {
    const events: any[] = [];
    const g = globalThis as any;
    g.window = g.window ?? { dispatchEvent: (e: any) => events.push(e), addEventListener() {} };
    g.CustomEvent = g.CustomEvent ?? class { type: string; detail: any; constructor(t: string, i: any) { this.type = t; this.detail = i?.detail } };
    const realSet = g.localStorage.setItem;
    g.localStorage.setItem = () => { const e: any = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
    try {
      expect(() => { const id = S().startSession(); S().addClimb(id, { grade: 3, attempts: 1, result: 'flash' }); }).not.toThrow();
      expect(S().sessions[0].climbs).toHaveLength(1); // 内存里的数据还在
    } finally {
      g.localStorage.setItem = realSet;
    }
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].type).toBe('sendit:storage-error');
    expect(events[0].detail).toMatchObject({ where: 'local', quota: true });
  });
});

describe('V2 存储:videosLoad 区分「读回成功但为空」与「读回失败」', () => {
  it('初始/不支持 IndexedDB 的环境:不是 ok(node 无 indexedDB → failed),清理方不得据此动手', () => {
    expect(['pending', 'failed']).toContain(S().videosLoad);
    expect(S().videosLoad).not.toBe('ok');
  });
});

describe('T5 体感 feel', () => {
  beforeEach(() => S().clearAll());

  it('合法值保留;feel 不影响 grade / result / attempts', () => {
    const c = normalizeClimb({ result: 'send' as const, attempts: 3, feel: 'hard', grade: 4 });
    expect(c).toMatchObject({ feel: 'hard', grade: 4, result: 'send', attempts: 3 });
  });

  it('非法值直接删键:不猜大小写、不兜底成 fair', () => {
    for (const bad of ['Soft', 'FAIR', '', 'unrated', 1, null, {}, []]) {
      const c = normalizeClimb({ result: 'flash' as const, attempts: 1, feel: bad });
      expect('feel' in c).toBe(false);
    }
  });

  it('没带 feel 的老数据:不会凭空长出这个键', () => {
    expect('feel' in normalizeClimb({ result: 'project' as const, attempts: 1 })).toBe(false);
  });

  it('addClimb 带 feel 能存;updateClimb 传 undefined = 取消标注', () => {
    const sid = S().startSession({ gym: '岩时' });
    const c = S().addClimb(sid, { grade: 3, attempts: 1, result: 'flash', feel: 'soft' });
    expect(S().sessions[0].climbs[0].feel).toBe('soft');
    S().updateClimb(sid, c.id, { feel: undefined });
    expect('feel' in S().sessions[0].climbs[0]).toBe(false);
    S().updateClimb(sid, c.id, { feel: 'hard' });
    expect(S().sessions[0].climbs[0].feel).toBe('hard');
  });

  it('编辑别的字段不会把已有的 feel 弄丢', () => {
    const sid = S().startSession({ gym: '岩时' });
    const c = S().addClimb(sid, { grade: 3, attempts: 1, result: 'flash', feel: 'fair' });
    S().updateClimb(sid, c.id, { note: '手感好' });
    expect(S().sessions[0].climbs[0]).toMatchObject({ feel: 'fair', note: '手感好' });
  });

  it('旧备份(没有 feel)能正常导入,线路原样保留', () => {
    const old = JSON.stringify({ app: 'sendit', version: 2, sessions: [
      { id: 's1', date: '2026-11-01', startedAt: 1, climbs: [{ id: 'c1', sessionId: 's1', grade: 3, attempts: 1, result: 'flash', createdAt: 1 }] },
    ] });
    expect(S().importJSON(old).ok).toBe(true);
    const c = S().sessions[0].climbs[0];
    expect(c).toMatchObject({ id: 'c1', grade: 3, result: 'flash' });
    expect('feel' in c).toBe(false);
  });

  it('v1 备份(裸数组)同样能导入', () => {
    const v1 = JSON.stringify([{ id: 's1', date: '2026-11-01', startedAt: 1, climbs: [{ id: 'c1', sessionId: 's1', grade: 2, attempts: 2, result: 'send', createdAt: 1 }] }]);
    expect(S().importJSON(v1).ok).toBe(true);
    expect(S().sessions[0].climbs[0].grade).toBe(2);
  });

  it('备份里带脏 feel:只清掉这个字段,其余不动,整份仍可导入', () => {
    const dirty = JSON.stringify({ app: 'sendit', version: 2, sessions: [
      { id: 's1', date: '2026-11-01', startedAt: 1, climbs: [
        { id: 'c1', sessionId: 's1', grade: 3, attempts: 1, result: 'flash', createdAt: 1, feel: 'Soft' },
        { id: 'c2', sessionId: 's1', grade: 4, attempts: 2, result: 'send', createdAt: 2, feel: 'hard' },
      ] },
    ] });
    expect(S().importJSON(dirty).ok).toBe(true);
    const [a, b] = S().sessions[0].climbs;
    expect('feel' in a).toBe(false);
    expect(b.feel).toBe('hard');
  });

  it('导出 → 导入往返:feel 不丢,version 升级为 3', () => {
    const sid = S().startSession({ gym: '岩时' });
    S().addClimb(sid, { grade: 5, attempts: 3, result: 'send', feel: 'hard' });
    const json = S().exportJSON();
    expect(JSON.parse(json).version).toBe(3);
    S().clearAll();
    expect(S().importJSON(json).ok).toBe(true);
    expect(S().sessions[0].climbs[0].feel).toBe('hard');
  });
});


describe('R2 & V5.1 导入安全:预览、合并/覆盖、版本闸门、重复 ID 拒收、撤销', () => {
  beforeEach(() => S().clearAll());

  const backupOf = (sessions: unknown[], extra: Record<string, unknown> = {}) =>
    JSON.stringify({ app: 'sendit', version: 3, sessions, ...extra });

  const sess = (id: string, startedAt: number, climbs: unknown[] = [], extra: Record<string, unknown> = {}) => ({
    id, date: '2026-11-01', startedAt, updatedAt: startedAt, climbs, ...extra,
  });
  const climb = (id: string, createdAt = 1, extra: Record<string, unknown> = {}) => ({
    id, sessionId: 'x', grade: 3, attempts: 1, result: 'flash', createdAt, updatedAt: createdAt, ...extra,
  });

  it('空库导入:summary 统计新增,没有丢弃', () => {
    const res = S().importJSON(backupOf([sess('s1', 1, [climb('c1')]), sess('s2', 2, [climb('c2'), climb('c3')])]));
    expect(res.ok).toBe(true);
    expect(res.summary).toMatchObject({
      mode: 'merge',
      backupSessions: 2, backupClimbs: 3,
      addedSessions: 2, addedClimbs: 3,
      droppedSessions: 0, droppedClimbs: 0, droppedVideos: 0,
    });
  });

  it('导入同一份两次幂等:默认合并与显式覆盖均无新增也无丢弃', () => {
    const json = backupOf([sess('s1', 1, [climb('c1')])]);
    S().importJSON(json);
    const againMerge = S().importJSON(json);
    expect(againMerge.ok).toBe(true);
    expect(againMerge.summary).toMatchObject({ addedSessions: 0, droppedSessions: 0, replacedSessions: 0 });

    const againReplace = S().importJSON(json, { mode: 'replace' });
    expect(againReplace.ok).toBe(true);
    expect(againReplace.summary).toMatchObject({ addedSessions: 0, droppedSessions: 0, replacedSessions: 1 });
  });

  it('默认合并导入旧备份不丢本机新记录;显式 replace 覆盖模式则丢弃并准确汇报', () => {
    const id = S().startSession({ date: '2026-12-20', gym: 'NEW' });
    S().addClimb(id, { grade: 5, attempts: 1, result: 'flash' });
    S().addClimb(id, { grade: 4, attempts: 1, result: 'flash' });
    S().endSession(id);
    const old = backupOf([sess('s-old', 1, [climb('c-old')])]);

    // 默认 merge: 保留本机 NEW + 合入 s-old → 共 2 条
    const merged = S().importJSON(old);
    expect(merged.ok).toBe(true);
    expect(merged.summary).toMatchObject({ droppedSessions: 0, droppedClimbs: 0, addedSessions: 1, keptLocalSessions: 1 });
    expect(S().sessions).toHaveLength(2);

    // 显式 replace: 只留 s-old，准确汇报丢弃本机 1 次攀岩 2 条线路
    const replaced = S().importJSON(old, { mode: 'replace' });
    expect(replaced.ok).toBe(true);
    expect(replaced.summary).toMatchObject({ droppedSessions: 1, droppedClimbs: 2 });
    expect(S().sessions).toHaveLength(1);
    expect(S().sessions[0].id).toBe('s-old');
  });

  it('视频元数据:默认合并保留本机场次视频并统计 backupVideosIgnored;replace 丢弃时汇报 droppedVideos', () => {
    const sid = S().startSession();
    S().addVideo({ id: 'v1', sessionId: sid, sizeBytes: 1, mime: 'video/mp4' });
    S().addVideo({ id: 'v2', sessionId: sid, sizeBytes: 1, mime: 'video/mp4' });
    const backupWithVideos = backupOf(
      [sess('other', 1)],
      { videos: [{ id: 'v-remote', sessionId: 'other', createdAt: 1, sizeBytes: 10, mime: 'video/mp4' }] },
    );

    const mergeRes = S().importJSON(backupWithVideos);
    expect(mergeRes.ok).toBe(true);
    expect(mergeRes.summary).toMatchObject({ droppedVideos: 0, backupVideosIgnored: 1 });
    expect(S().videos.map((v) => v.id).sort()).toEqual(['v1', 'v2']);

    const replaceRes = S().importJSON(backupWithVideos, { mode: 'replace' });
    expect(replaceRes.ok).toBe(true);
    expect(replaceRes.summary).toMatchObject({ droppedVideos: 2, backupVideosIgnored: 1 });
    expect(S().videos).toEqual([]);
  });

  it('重复 session / climb / routeSet / route id 全部拒收且不污染现有数据', () => {
    const existing = S().startSession({ gym: 'KEEP' });
    S().endSession(existing);

    const r1 = S().importJSON(backupOf([sess('dup', 100, [climb('c1')]), sess('dup', 200, [climb('c2')])]));
    expect(r1.ok).toBe(false);
    expect(r1.error).toContain('攀岩记录');

    const r2 = S().importJSON(backupOf([sess('s1', 1, [climb('c1', 10), climb('c1', 20)])]));
    expect(r2.ok).toBe(false);
    expect(r2.error).toContain('线路记录');

    const r3 = S().importJSON(backupOf([], {
      routeSets: [
        { id: 'rs1', gym: '岩时', setDate: '2026-12-01' },
        { id: 'rs1', gym: '岩时', setDate: '2026-12-02' },
      ],
    }));
    expect(r3.ok).toBe(false);
    expect(r3.error).toContain('换线批次');

    const r4 = S().importJSON(backupOf([], {
      routeSets: [{ id: 'rs1', gym: '岩时', setDate: '2026-12-01' }],
      routes: [
        { id: 'r1', routeSetId: 'rs1', label: '红 1', grade: 3 },
        { id: 'r1', routeSetId: 'rs1', label: '红 2', grade: 4 },
      ],
    }));
    expect(r4.ok).toBe(false);
    expect(r4.error).toContain('换线线路');

    // 原有数据毫发无损
    expect(S().sessions).toHaveLength(1);
    expect(S().sessions[0].gym).toBe('KEEP');
  });

  it('version > 3 或非法 version 拒绝导入并给出清晰中文报错', () => {
    const rHigh = S().importJSON(JSON.stringify({ app: 'sendit', version: 99, sessions: [sess('s1', 1)] }));
    expect(rHigh.ok).toBe(false);
    expect(rHigh.error).toContain('更新 App');

    for (const badV of [0, -2, 1.5, '3', null]) {
      const rBad = S().importJSON(JSON.stringify({ app: 'sendit', version: badV, sessions: [sess('s1', 1)] }));
      expect(rBad.ok).toBe(false);
      expect(rBad.error).toContain('版本号无效');
    }
    expect(S().sessions).toEqual([]);
  });

  it('version 缺失、1、2、3 与 v1 裸数组都照常导入', () => {
    expect(S().importJSON(JSON.stringify({ sessions: [sess('a', 1)] })).ok).toBe(true);
    expect(S().importJSON(JSON.stringify({ version: 1, sessions: [sess('b', 2)] })).ok).toBe(true);
    expect(S().importJSON(JSON.stringify({ version: 2, sessions: [sess('c', 3)] })).ok).toBe(true);
    expect(S().importJSON(JSON.stringify({ version: 3, sessions: [sess('d', 4)] })).ok).toBe(true);
    expect(S().importJSON(JSON.stringify([sess('e', 5)])).ok).toBe(true);
    expect(S().sessions).toHaveLength(5);
  });

  it('脏 feel 仍被清掉,summary 正常返回', () => {
    const res = S().importJSON(backupOf([sess('s1', 1, [climb('c1', 1, { feel: 'Soft' })])]));
    expect(res.ok).toBe(true);
    expect('feel' in S().sessions[0].climbs[0]).toBe(false);
  });

  it('不带 routeSets 的备份:默认合并保留本地日历;replace 模式清空并报出数量', () => {
    const rs = S().addRouteSet({ gym: '岩时', setDate: '2026-12-01' });
    S().addRoute({ routeSetId: rs.id, label: '红 1', grade: 3 });

    const merged = S().importJSON(backupOf([sess('s1', 1)]));
    expect(merged.ok).toBe(true);
    expect(merged.summary).toMatchObject({ droppedRouteSets: 0, droppedRoutes: 0 });
    expect(S().routeSets).toHaveLength(1);
    expect(S().routes).toHaveLength(1);

    const replaced = S().importJSON(backupOf([sess('s1', 1)]), { mode: 'replace' });
    expect(replaced.ok).toBe(true);
    expect(replaced.summary).toMatchObject({ droppedRouteSets: 1, droppedRoutes: 1, hasRouteSets: false });
    expect(S().routeSets).toEqual([]);
    expect(S().routes).toEqual([]);
  });

  it('导入带 routeSets 的备份:日历保留,不报清空', () => {
    const rs = { id: 'rs1', gym: '岩时', setDate: '2026-12-01' };
    const route = { id: 'r1', routeSetId: 'rs1', label: '红 1', grade: 3 };
    const res = S().importJSON(JSON.stringify({ app: 'sendit', version: 2, sessions: [sess('s1', 1)], routeSets: [rs], routes: [route] }));
    expect(res.ok).toBe(true);
    expect(res.summary).toMatchObject({ droppedRouteSets: 0, droppedRoutes: 0, invalidRouteSets: 0, invalidRoutes: 0 });
    expect(S().routeSets.map((x) => x.id)).toEqual(['rs1']);
    expect(S().routes.map((x) => x.id)).toEqual(['r1']);
  });

  it('撤销快照能把导入前的数据(含 tombstones)原样恢复', () => {
    const id = S().startSession({ date: '2026-12-21', gym: 'LOCAL' });
    const c = S().addClimb(id, { grade: 6, attempts: 2, result: 'send' });
    S().addVideo({ id: 'v-local', sessionId: id, sizeBytes: 1, mime: 'video/mp4' });
    const gone = S().createPastSession('2026-12-01', 'GONE');
    S().removeSession(gone);
    expect(S().tombstones.sessions[gone]).toBeGreaterThan(0);

    const snapshot = takeImportSnapshot(S());
    S().importJSON(backupOf([sess('other', 1)]), { mode: 'replace' });
    expect(S().sessions).toHaveLength(1);
    expect(S().videos).toEqual([]);
    expect(S().tombstones.sessions[gone]).toBeUndefined();

    useStore.setState(snapshot);
    expect(S().sessions[0].gym).toBe('LOCAL');
    expect(S().sessions[0].climbs[0].id).toBe(c.id);
    expect(S().videos.map((v) => v.id)).toEqual(['v-local']);
    expect(S().tombstones.sessions[gone]).toBeGreaterThan(0);
  });
});

describe('V5.1 数据可信: updatedAt 写入、墓碑传播与 28+27 防丢合并', () => {
  beforeEach(() => S().clearAll());

  it('创建/更新各实体均自动写入 updatedAt;删除各实体均写入 tombstones 并随 v3 导出', () => {
    const sid = S().startSession({ gym: '岩时' });
    const c = S().addClimb(sid, { grade: 4, attempts: 2, result: 'send' });
    const rs = S().addRouteSet({ gym: '岩时', setDate: '2026-12-01' });
    const r = S().addRoute({ routeSetId: rs.id, label: '蓝 1', grade: 4 });
    const v = S().addVideo({ id: 'v-ts', sessionId: sid, climbId: c.id, sizeBytes: 100, mime: 'video/mp4' });

    expect(S().sessions[0].updatedAt).toBeGreaterThan(0);
    expect(c.updatedAt).toBeGreaterThan(0);
    expect(rs.updatedAt).toBeGreaterThan(0);
    expect(r.updatedAt).toBeGreaterThan(0);
    expect(v.updatedAt).toBeGreaterThan(0);

    S().updateSession(sid, { note: '手感好' });
    S().updateClimb(sid, c.id, { grade: 5 });
    S().updateRouteSet(rs.id, { wall: 'B墙' });
    S().updateRoute(r.id, { grade: 5 });
    S().updateVideo(v.id, { durationSec: 12 });

    expect(S().sessions[0].updatedAt).toBeGreaterThanOrEqual(c.updatedAt!);
    expect(S().routeSets[0].updatedAt).toBeGreaterThanOrEqual(rs.updatedAt!);
    expect(S().routes[0].updatedAt).toBeGreaterThanOrEqual(r.updatedAt!);
    expect(S().videos[0].updatedAt).toBeGreaterThanOrEqual(v.updatedAt!);

    S().removeVideo(v.id);
    S().removeClimb(sid, c.id);
    S().removeRoute(r.id);
    S().removeRouteSet(rs.id);
    S().removeSession(sid);

    const exported = JSON.parse(S().exportJSON());
    expect(exported.version).toBe(3);
    expect(exported.tombstones.videos[v.id]).toBeGreaterThan(0);
    expect(exported.tombstones.climbs[c.id]).toBeGreaterThan(0);
    expect(exported.tombstones.routes[r.id]).toBeGreaterThan(0);
    expect(exported.tombstones.routeSets[rs.id]).toBeGreaterThan(0);
    expect(exported.tombstones.sessions[sid]).toBeGreaterThan(0);
  });

  it('28 次本地记录导入旧 27 次备份 → 仍保持 28 次且第 28 次视频完好', () => {
    for (let i = 1; i <= 27; i += 1) {
      const d = `2026-11-${String(i).padStart(2, '0')}`;
      const id = S().createPastSession(d, '岩时');
      S().addClimb(id, { grade: 3, attempts: 1, result: 'flash' });
    }
    const old27Backup = S().exportJSON();

    const s28 = S().createPastSession('2026-11-28', '岩时');
    S().addClimb(s28, { grade: 6, attempts: 2, result: 'send' });
    S().addVideo({ id: 'v-28', sessionId: s28, sizeBytes: 500, mime: 'video/mp4' });
    expect(S().sessions).toHaveLength(28);

    const res = S().importJSON(old27Backup);
    expect(res.ok).toBe(true);
    expect(S().sessions).toHaveLength(28);
    expect(S().sessions.some((s) => s.id === s28)).toBe(true);
    expect(S().videos.map((v) => v.id)).toEqual(['v-28']);
    expect(res.summary).toMatchObject({ droppedSessions: 0, droppedVideos: 0, keptLocalSessions: 1 });
  });

  it('墓碑跨设备合并生效:本地删掉后导入旧备份不复活;更新的编辑可恢复', () => {
    const sid = S().createPastSession('2026-12-01', '岩时');
    S().addClimb(sid, { grade: 4, attempts: 1, result: 'flash' });
    const oldBackup = S().exportJSON();

    // 删除该场次，产生墓碑
    S().removeSession(sid);
    expect(S().sessions).toHaveLength(0);
    const delTs = S().tombstones.sessions[sid];
    expect(delTs).toBeGreaterThan(0);

    // 导入旧备份(updatedAt <= delTs) → 不复活
    const res1 = S().importJSON(oldBackup);
    expect(res1.ok).toBe(true);
    expect(S().sessions).toHaveLength(0);

    // 对方在 delTs 之后修改并导出 → 恢复
    const parsed = JSON.parse(oldBackup);
    parsed.sessions[0].updatedAt = delTs + 5000;
    parsed.sessions[0].gym = '已恢复岩馆';
    const res2 = S().importJSON(JSON.stringify(parsed));
    expect(res2.ok).toBe(true);
    expect(S().sessions).toHaveLength(1);
    expect(S().sessions[0].gym).toBe('已恢复岩馆');
    expect(S().tombstones.sessions[sid]).toBeUndefined();
  });

  it('备份里的 climb 墓碑会删掉同场次较旧的线路，并自动解除挂在该线路上的视频 climbId', () => {
    const sid = S().startSession({ gym: '岩时' });
    const c1 = S().addClimb(sid, { grade: 4, attempts: 1, result: 'flash' });
    const c2 = S().addClimb(sid, { grade: 5, attempts: 2, result: 'send' });
    S().addVideo({ id: 'v-on-c1', sessionId: sid, climbId: c1.id, sizeBytes: 100, mime: 'video/mp4' });
    const snap = JSON.parse(S().exportJSON());
    const delAt = (c1.updatedAt ?? Date.now()) + 1000;
    snap.sessions[0].climbs = snap.sessions[0].climbs.filter((x: { id: string }) => x.id !== c1.id);
    snap.tombstones.climbs[c1.id] = delAt;

    const res = S().importJSON(JSON.stringify(snap));
    expect(res.ok).toBe(true);
    expect(S().sessions[0].climbs.map((x) => x.id)).toEqual([c2.id]);
    expect(S().videos).toHaveLength(1);
    expect(S().videos[0].climbId).toBeUndefined();
  });
});
