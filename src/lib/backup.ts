// 备份提醒:数据只在本机,iOS 长期不开的站点存储可能被清。
// 判定逻辑是纯函数(可测),读写 localStorage 的部分单独放在下面。

import type { Grade, Route, RouteSet, Session, VideoClip } from '@/types';

export interface BackupMeta {
  /** 上次导出时间戳 */
  lastExportAt?: number;
  /** 上次导出时的线路总数 */
  lastExportClimbs?: number;
  /** 上次点"之后再说"的时间戳 */
  dismissedAt?: number;
}

export const REMIND_MIN_CLIMBS = 20;
export const REMIND_NEW_CLIMBS = 20;
export const REMIND_AFTER_DAYS = 30;
export const SNOOZE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export function shouldRemindBackup(
  input: { climbs: number; isDemo: boolean; now: number },
  meta: BackupMeta,
): boolean {
  const { climbs, isDemo, now } = input;
  if (isDemo || climbs < REMIND_MIN_CLIMBS) return false;
  if (meta.dismissedAt && now - meta.dismissedAt < SNOOZE_DAYS * DAY) return false;
  if (!meta.lastExportAt) return true;
  const added = climbs - (meta.lastExportClimbs ?? 0);
  return added >= REMIND_NEW_CLIMBS || now - meta.lastExportAt >= REMIND_AFTER_DAYS * DAY;
}

/** 「上次备份」的人话描述 */
export function describeLastBackup(meta: BackupMeta, now = Date.now()): string | null {
  if (!meta.lastExportAt) return null;
  const days = Math.floor((now - meta.lastExportAt) / DAY);
  if (days <= 0) return '今天';
  return `${days} 天前`;
}

const KEY = 'sendit.backup.v1';

export function readBackupMeta(): BackupMeta {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? (v as BackupMeta) : {};
  } catch {
    return {};
  }
}

export function writeBackupMeta(patch: BackupMeta): BackupMeta {
  const next = { ...readBackupMeta(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 无痕模式等:忽略,最坏就是多提醒几次 */
  }
  return next;
}

/** 触发浏览器下载 JSON,并记下"刚备份过" */
export function downloadBackup(json: string, fileName: string, climbs: number): BackupMeta {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return writeBackupMeta({ lastExportAt: Date.now(), lastExportClimbs: climbs, dismissedAt: undefined });
}

/* ===================== 导入安全(R2) =====================
 * 导入是「整库替换」:备份里没有的本地记录会被丢掉。
 * 所以导入前必须先算清差异、让用户看到具体数字;文件里有重复 id 的先去重;
 * 版本比当前 App 新的直接拒绝,避免用旧代码截断新数据。
 */

/** 当前 App 支持的最新备份格式版本。导出仍写 2(R2 不改导出格式) */
export const BACKUP_MAX_VERSION = 2;

export function isValidSession(s: unknown): s is Session {
  const x = s as Session | null;
  return !!x && typeof x.id === 'string' && typeof x.date === 'string'
    && typeof x.startedAt === 'number' && Array.isArray(x.climbs);
}

export interface ImportSummary {
  /** 备份(去重后)里的总次数与总线路数 */
  backupSessions: number;
  backupClimbs: number;
  /** 与本地同 id、将被替换的 */
  replacedSessions: number;
  replacedClimbs: number;
  /** 备份里有、本地没有的 */
  addedSessions: number;
  addedClimbs: number;
  /** 本地有、备份里没有的 —— 导入后会消失 */
  droppedSessions: number;
  droppedClimbs: number;
  /** 因所属攀岩不在备份里而被丢掉的视频元数据 */
  droppedVideos: number;
  /** 文件里重复的 session / climb id(已合并) */
  duplicateSessions: number;
  duplicateClimbs: number;
}

export interface ImportCurrent {
  sessions: Session[];
  videos: VideoClip[];
}

export type ImportPreview =
  | { ok: true; sessions: Session[]; payload: unknown; summary: ImportSummary }
  | { ok: false; error: string };

/** 差异为 0(没有新增/丢弃/重复)时,确认弹窗用简短文案 */
export function hasImportDiff(summary: ImportSummary): boolean {
  return summary.addedSessions + summary.addedClimbs + summary.droppedSessions
    + summary.droppedClimbs + summary.droppedVideos + summary.duplicateSessions
    + summary.duplicateClimbs > 0;
}

const climbCount = (sessions: Session[]) => sessions.reduce((n, s) => n + s.climbs.length, 0);

/**
 * 解析备份 + 版本校验 + 去重 + 差异计算。纯函数,导入确认弹窗与 importJSON 共用,
 * 保证「弹窗里说的」和「真正导入的」是同一套计算。
 */
export function previewImport(json: string, current: ImportCurrent): ImportPreview {
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    return { ok: false, error: '不是合法的 JSON 文件' };
  }

  const rawVersion = Array.isArray(payload) ? undefined : (payload as { version?: unknown } | null)?.version;
  const version = rawVersion == null ? undefined : Number(rawVersion);
  if (version !== undefined && Number.isFinite(version) && version > BACKUP_MAX_VERSION) {
    return { ok: false, error: `这份备份来自更新版本的 App(格式 v${version}),请先更新 App 再导入` };
  }

  const list: unknown = Array.isArray(payload)
    ? payload
    : (payload as { sessions?: unknown } | null)?.sessions;
  if (!Array.isArray(list) || !list.every(isValidSession)) {
    return { ok: false, error: '文件格式不对:找不到有效的攀岩记录' };
  }

  // session 去重:同 id 保留 startedAt 较新的
  const byId = new Map<string, Session>();
  let duplicateSessions = 0;
  for (const s of list as Session[]) {
    const prev = byId.get(s.id);
    if (!prev) {
      byId.set(s.id, s);
      continue;
    }
    duplicateSessions += 1;
    if (s.startedAt > prev.startedAt) byId.set(s.id, s);
  }

  // 同一次攀岩里 climb id 重复:保留 createdAt 较新的
  let duplicateClimbs = 0;
  const sessions: Session[] = [...byId.values()].map((s) => {
    const climbs = new Map<string, Session['climbs'][number]>();
    for (const c of s.climbs) {
      if (!c || typeof c.id !== 'string') continue;
      const prev = climbs.get(c.id);
      if (!prev) {
        climbs.set(c.id, c);
        continue;
      }
      duplicateClimbs += 1;
      if ((c.createdAt ?? 0) > (prev.createdAt ?? 0)) climbs.set(c.id, c);
    }
    return { ...s, climbs: [...climbs.values()] };
  });

  const backupIds = new Set(sessions.map((s) => s.id));
  const localIds = new Set(current.sessions.map((s) => s.id));

  const summary: ImportSummary = {
    backupSessions: sessions.length,
    backupClimbs: climbCount(sessions),
    replacedSessions: 0,
    replacedClimbs: 0,
    addedSessions: 0,
    addedClimbs: 0,
    droppedSessions: 0,
    droppedClimbs: 0,
    droppedVideos: current.videos.filter((v) => !backupIds.has(v.sessionId)).length,
    duplicateSessions,
    duplicateClimbs,
  };

  for (const s of sessions) {
    if (localIds.has(s.id)) {
      summary.replacedSessions += 1;
      summary.replacedClimbs += s.climbs.length;
    } else {
      summary.addedSessions += 1;
      summary.addedClimbs += s.climbs.length;
    }
  }
  for (const s of current.sessions) {
    if (!backupIds.has(s.id)) {
      summary.droppedSessions += 1;
      summary.droppedClimbs += s.climbs.length;
    }
  }

  return { ok: true, sessions, payload, summary };
}

/* ---- 撤销导入:内存快照(刷新页面即失效) ---- */
export interface ImportSnapshot {
  sessions: Session[];
  routeSets: RouteSet[];
  routes: Route[];
  videos: VideoClip[];
  activeSessionId: string | null;
  lastGrade: Grade;
}

/** 快照只保存引用:store 的更新都是整数组替换,不会原地改这些对象 */
export function takeImportSnapshot(s: ImportSnapshot): ImportSnapshot {
  return {
    sessions: s.sessions,
    routeSets: s.routeSets,
    routes: s.routes,
    videos: s.videos,
    activeSessionId: s.activeSessionId,
    lastGrade: s.lastGrade,
  };
}

const countText = (sessions: number, climbs: number): string => {
  const parts: string[] = [];
  if (sessions > 0) parts.push(`${sessions} 次攀岩`);
  if (climbs > 0) parts.push(`${climbs} 条线路`);
  return parts.join('、') || '0 条记录';
};

/** 确认弹窗里的人话差异说明。数字全部来自 previewImport,和真正导入的一致。 */
export function describeImportDiff(sum: ImportSummary): string {
  const parts: string[] = [];
  if (sum.droppedSessions > 0 || sum.droppedClimbs > 0) {
    parts.push(`将丢弃你备份之后新记的 ${countText(sum.droppedSessions, sum.droppedClimbs)}`);
  }
  if (sum.droppedVideos > 0) {
    parts.push(`另有 ${sum.droppedVideos} 段视频的记录会失去归属,视频文件之后会被清理`);
  }
  if (sum.addedSessions > 0 || sum.addedClimbs > 0) {
    parts.push(`备份里有 ${countText(sum.addedSessions, sum.addedClimbs)} 会一起导入`);
  }
  if (sum.replacedSessions > 0) {
    parts.push(`${sum.replacedSessions} 次已有攀岩会被备份里的记录替换`);
  }
  if (sum.duplicateSessions > 0 || sum.duplicateClimbs > 0) {
    parts.push(`文件里有 ${sum.duplicateSessions} 条重复攀岩、${sum.duplicateClimbs} 条重复线路,已合并`);
  }
  return `${parts.join(';')}。`;
}
