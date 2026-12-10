// 备份提醒:数据只在本机,iOS 长期不开的站点存储可能被清。
// 判定逻辑是纯函数(可测),读写 localStorage 的部分单独放在下面。

import type { Climb, Grade, Route, RouteSet, Session, VideoClip } from '@/types';

export interface BackupMeta {
  lastExportAt?: number;
  lastExportClimbs?: number;
  dismissedAt?: number;
}

export const REMIND_MIN_CLIMBS = 20;
export const REMIND_NEW_CLIMBS = 20;
export const REMIND_AFTER_DAYS = 30;
export const SNOOZE_DAYS = 7;
const DAY = 86_400_000;

export function shouldRemindBackup(
  { climbs, isDemo, now }: { climbs: number; isDemo: boolean; now: number },
  meta: BackupMeta,
): boolean {
  if (isDemo || climbs < REMIND_MIN_CLIMBS) return false;
  if (meta.dismissedAt && now - meta.dismissedAt < SNOOZE_DAYS * DAY) return false;
  return !meta.lastExportAt || climbs - (meta.lastExportClimbs ?? 0) >= REMIND_NEW_CLIMBS || now - meta.lastExportAt >= REMIND_AFTER_DAYS * DAY;
}

export function describeLastBackup(meta: BackupMeta, now = Date.now()): string | null {
  if (!meta.lastExportAt) return null;
  const days = Math.floor((now - meta.lastExportAt) / DAY);
  return days <= 0 ? '今天' : `${days} 天前`;
}

const KEY = 'sendit.backup.v1';

export function readBackupMeta(): BackupMeta {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? (v as BackupMeta) : {};
  } catch { return {}; }
}

export function writeBackupMeta(patch: BackupMeta): BackupMeta {
  const next = { ...readBackupMeta(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export type BackupPlatform = 'ios' | 'android' | 'desktop';

export function detectBackupPlatform(ua: string, touchPoints = 0): BackupPlatform {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
}

export interface BackupDestination { title: string; steps: string[]; truth: string }

export function backupDestination(platform: BackupPlatform): BackupDestination {
  const f = '找到这个 json', d = '只留在下载目录不算备份:';
  if (platform === 'ios') return {
    title: '文件存到了「文件」App → 下载',
    steps: [`打开「文件」App,进「浏览」→「下载」${f}`, '长按它 →「移动」,存进 iCloud 云盘或网盘', '也可以点分享,发到微信收藏或网盘'],
    truth: '只躺在「下载」里不算备份:清空间、换手机、无痕窗口都可能把它弄没。',
  };
  if (platform === 'android') return {
    title: '文件存到了系统的「下载」文件夹',
    steps: [`打开文件管理器 →「下载」${f}`, '把它移到网盘文件夹,或分享到网盘/微信收藏', '再传到电脑留一份更稳'],
    truth: `${d}清理缓存、换手机都可能一起没。`,
  };
  return {
    title: '文件存到了浏览器的下载目录',
    steps: [`打开下载目录${f}`, '把它挪到网盘、移动硬盘或另一台电脑', '不要只留在临时下载目录里'],
    truth: `${d}重装系统、清下载都可能删掉。`,
  };
}

export function describeBackupStatus(meta: BackupMeta, currentClimbs: number, now = Date.now()): string {
  if (!meta.lastExportAt) return '还没备份过 · 战绩可带走,视频文件不在里面';
  const days = Math.floor((now - meta.lastExportAt) / DAY);
  const at = meta.lastExportClimbs ?? 0;
  const added = currentClimbs - at;
  return `上次备份:${days <= 0 ? '今天' : `${days} 天前`} · 当时 ${at} 条,${added > 0 ? `之后新增 ${added} 条` : added < 0 ? `现在 ${currentClimbs} 条` : '没有新增'}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback */ }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export function downloadBackup(json: string, fileName: string, climbs: number): BackupMeta {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return writeBackupMeta({ lastExportAt: Date.now(), lastExportClimbs: climbs, dismissedAt: undefined });
}

/* ===================== 导入安全 & 合并导入(V5.1) ===================== */

export const BACKUP_MAX_VERSION = 3;
export type ImportMode = 'merge' | 'replace';
export interface ImportOptions { mode?: ImportMode }

export interface TombstoneMap {
  sessions: Record<string, number>;
  climbs: Record<string, number>;
  routeSets: Record<string, number>;
  routes: Record<string, number>;
  videos: Record<string, number>;
}

const TOMB_KEYS = ['sessions', 'climbs', 'routeSets', 'routes', 'videos'] as const;
const isStr = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export const emptyTombstones = (): TombstoneMap => ({ sessions: {}, climbs: {}, routeSets: {}, routes: {}, videos: {} });

const putTomb = (b: Record<string, number>, id: string, ts?: number) => {
  const n = num(ts);
  if (n && n > 0 && !(b[id] >= n)) b[id] = n;
};

export function normalizeTombstones(raw: unknown): TombstoneMap {
  const out = emptyTombstones();
  if (!raw || typeof raw !== 'object') return out;
  for (const k of TOMB_KEYS) {
    const rec = (raw as Record<string, unknown>)[k];
    if (rec && typeof rec === 'object') for (const [id, ts] of Object.entries(rec as Record<string, unknown>)) putTomb(out[k], id, ts as number);
  }
  return out;
}

function mergeTombs(a: TombstoneMap, b: TombstoneMap): TombstoneMap {
  const out = normalizeTombstones(a);
  for (const k of TOMB_KEYS) for (const [id, ts] of Object.entries(b[k])) putTomb(out[k], id, ts);
  return out;
}

const createdTs = (x: { updatedAt?: number; createdAt?: number }) => num(x.updatedAt) ?? num(x.createdAt) ?? 0;
const updatedTs = (x: { updatedAt?: number }) => num(x.updatedAt) ?? 0;
export const sessionUpdatedAt = (s: Session) => num(s.updatedAt) ?? num(s.endedAt) ?? num(s.startedAt) ?? 0;
export const climbUpdatedAt = createdTs as (c: Climb) => number;
export const routeSetUpdatedAt = updatedTs as (rs: RouteSet) => number;
export const routeUpdatedAt = updatedTs as (r: Route) => number;
export const videoUpdatedAt = createdTs as (v: VideoClip) => number;

const byCreatedAsc = (a: Climb, b: Climb) => a.createdAt - b.createdAt;
const climbCount = (list: Session[]) => list.reduce((n, s) => n + s.climbs.length, 0);
const idSet = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
const countMissing = (xs: { id: string }[], ids: Set<string>) => xs.filter((x) => !ids.has(x.id)).length;

function cleanLive<T extends { id: string; deletedAt?: number }>(
  items: T[], tomb: Record<string, number>, tsOf: (x: T) => number,
): T[] {
  const out: T[] = [];
  for (const x of items) {
    putTomb(tomb, x.id, x.deletedAt);
    const d = num(x.deletedAt);
    if (d !== undefined && d >= tsOf(x)) continue;
    if ('deletedAt' in x) { const c = { ...x }; delete c.deletedAt; out.push(c); } else out.push(x);
  }
  return out;
}

const cleanSessions = (list: Session[], tomb: TombstoneMap, bind: boolean): Session[] =>
  cleanLive(list, tomb.sessions, sessionUpdatedAt).map((s) => ({
    ...s,
    climbs: cleanLive(s.climbs.filter((c) => c && isStr(c.id)), tomb.climbs, climbUpdatedAt)
      .map((c) => (bind ? { ...c, sessionId: s.id } : c)).sort(byCreatedAsc),
  }));

type MergeEv = 'k' | 'a' | 'r' | 'd';

function mergeItems<T extends { id: string }>(
  local: T[], backup: T[], tomb: Record<string, number>, tsOf: (x: T) => number,
  onEv?: (ev: MergeEv) => void,
): T[] {
  const lm = new Map(local.map((x) => [x.id, x]));
  const bm = new Map(backup.map((x) => [x.id, x]));
  const out: T[] = [];
  for (const id of new Set([...lm.keys(), ...bm.keys()])) {
    const l = lm.get(id), b = bm.get(id), t = tomb[id];
    const lt = l ? tsOf(l) : -Infinity, bt = b ? tsOf(b) : -Infinity;
    if (t !== undefined && t >= Math.max(lt, bt)) { if (l) onEv?.('d'); continue; }
    if (t !== undefined) delete tomb[id];
    if (l && b) { if (bt > lt) { onEv?.('r'); out.push(b); } else out.push(l); }
    else if (l) { onEv?.('k'); out.push(l); }
    else if (b) { onEv?.('a'); out.push(b); }
  }
  return out;
}

export const isValidSession = (s: unknown): s is Session => {
  const x = s as Session | null;
  return !!x && isStr(x.id) && isStr(x.date) && typeof x.startedAt === 'number' && Array.isArray(x.climbs);
};
export const isValidRouteSet = (x: unknown): x is RouteSet => {
  const v = x as RouteSet | null;
  return !!v && isStr(v.id) && isStr(v.gym) && isStr(v.setDate);
};
export const isValidRoute = (x: unknown): x is Route => {
  const v = x as Route | null;
  return !!v && isStr(v.id) && isStr(v.routeSetId) && isStr(v.label) && typeof v.grade === 'number';
};

export function shouldKeepLocalVideo(
  v: VideoClip, sessionIds: ReadonlySet<string>, tombstones: TombstoneMap, mode: ImportMode,
): boolean {
  if (!sessionIds.has(v.sessionId)) return false;
  return mode !== 'merge' || !(tombstones.videos[v.id] >= videoUpdatedAt(v));
}

export interface ImportSummary {
  mode: ImportMode;
  backupSessions: number;
  backupClimbs: number;
  replacedSessions: number;
  replacedClimbs: number;
  addedSessions: number;
  addedClimbs: number;
  keptLocalSessions: number;
  keptLocalClimbs: number;
  droppedSessions: number;
  droppedClimbs: number;
  droppedVideos: number;
  backupVideosIgnored: number;
  duplicateSessions: number;
  duplicateClimbs: number;
  droppedRouteSets: number;
  droppedRoutes: number;
  addedRouteSets: number;
  addedRoutes: number;
  invalidRouteSets: number;
  invalidRoutes: number;
  hasRouteSets: boolean;
}

export interface ImportCurrent {
  sessions: Session[];
  videos: VideoClip[];
  routeSets: RouteSet[];
  routes: Route[];
  tombstones?: TombstoneMap;
}

export type ImportPreview =
  | { ok: true; mode: ImportMode; sessions: Session[]; routeSets: RouteSet[]; routes: Route[]; tombstones: TombstoneMap; payload: unknown; summary: ImportSummary }
  | { ok: false; error: string };

export function hasImportDiff(s: ImportSummary): boolean {
  const base = s.addedSessions + s.addedClimbs + s.droppedSessions + s.droppedClimbs
    + s.droppedVideos + s.backupVideosIgnored + s.duplicateSessions + s.duplicateClimbs
    + s.droppedRouteSets + s.droppedRoutes + s.addedRouteSets + s.addedRoutes
    + s.invalidRouteSets + s.invalidRoutes;
  return (s.mode === 'merge' ? base + s.replacedSessions + s.replacedClimbs : base) > 0;
}

function findDup(ids: Iterable<string>): string | null {
  const seen = new Set<string>();
  for (const id of ids) { if (seen.has(id)) return id; seen.add(id); }
  return null;
}

export function previewImport(json: string, current: ImportCurrent, options?: ImportOptions): ImportPreview {
  const mode: ImportMode = options?.mode ?? 'merge';
  let payload: unknown;
  try { payload = JSON.parse(json); } catch { return { ok: false, error: '不是合法的 JSON 文件' }; }

  const badFmt = '文件格式不对:找不到有效的攀岩记录';
  const isArr = Array.isArray(payload);
  const obj = !isArr && payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  if (!isArr) {
    if (!obj) return { ok: false, error: badFmt };
    const v = obj.version;
    if (v !== undefined) {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { ok: false, error: '备份文件的版本号无效,无法导入' };
      if (v > BACKUP_MAX_VERSION) return { ok: false, error: `这份备份来自更新版本的 App(格式 v${v}),请先更新 App 再导入` };
    }
  }

  const list = isArr ? payload : obj?.sessions;
  if (!Array.isArray(list) || !list.every(isValidSession)) return { ok: false, error: badFmt };

  const rawSessions = list as Session[];
  const rawSets = Array.isArray(obj?.routeSets) ? obj.routeSets : [];
  const rawRoutes = Array.isArray(obj?.routes) ? obj.routes : [];
  const validSets = rawSets.filter(isValidRouteSet);
  const validRoutes = rawRoutes.filter(isValidRoute);

  for (const [kind, ids] of [
    ['攀岩记录', rawSessions.map((s) => s.id)],
    ['线路记录', rawSessions.flatMap((s) => s.climbs.filter((c) => c && isStr(c.id)).map((c) => c.id))],
    ['换线批次', validSets.map((x) => x.id)],
    ['换线线路', validRoutes.map((x) => x.id)],
  ] as [string, Iterable<string>][]) {
    const dup = findDup(ids);
    if (dup !== null) return { ok: false, error: `备份文件存在重复的${kind} ID(${dup}),已拒绝导入` };
  }

  const backupTomb = normalizeTombstones(obj?.tombstones);
  const localTomb = normalizeTombstones(current.tombstones);
  const backupSessions = cleanSessions(rawSessions, backupTomb, true);
  const backupSets = cleanLive(validSets, backupTomb.routeSets, routeSetUpdatedAt);
  const backupRoutesRaw = cleanLive(validRoutes, backupTomb.routes, routeUpdatedAt);
  const localSessions = cleanSessions(current.sessions, localTomb, false);
  const localSets = cleanLive(current.routeSets, localTomb.routeSets, routeSetUpdatedAt);
  const localRoutes = cleanLive(current.routes, localTomb.routes, routeUpdatedAt);
  for (const v of current.videos) putTomb(localTomb.videos, v.id, v.deletedAt);

  const isMerge = mode === 'merge';
  const resultTomb = isMerge ? mergeTombs(localTomb, backupTomb) : normalizeTombstones(backupTomb);
  const tombOf = (k: keyof TombstoneMap) => (isMerge ? resultTomb[k] : { ...resultTomb[k] });
  const lm = new Map((isMerge ? localSessions : []).map((s) => [s.id, s]));
  const bm = new Map(backupSessions.map((s) => [s.id, s]));
  const resultSessions: Session[] = [];
  let replacedSessions = 0, replacedClimbs = 0, addedSessions = 0, addedClimbs = 0;
  let keptLocalSessions = 0, keptLocalClimbs = 0, droppedSessions = 0, droppedClimbs = 0;

  for (const id of new Set([...lm.keys(), ...bm.keys()])) {
    const ls = lm.get(id), bs = bm.get(id), t = resultTomb.sessions[id];
    const lt = ls ? sessionUpdatedAt(ls) : -Infinity, bt = bs ? sessionUpdatedAt(bs) : -Infinity;
    if (t !== undefined && t >= Math.max(lt, bt)) {
      if (ls) { droppedSessions += 1; droppedClimbs += ls.climbs.length; }
      continue;
    }
    if (isMerge && t !== undefined) delete resultTomb.sessions[id];

    let updated = !!(ls && bs && bt > lt);
    const climbs = mergeItems(ls?.climbs ?? [], bs?.climbs ?? [], tombOf('climbs'), climbUpdatedAt, (ev) => {
      if (!isMerge) return;
      if (ev === 'k') keptLocalClimbs += 1;
      else if (ev === 'a') addedClimbs += 1;
      else if (ev === 'd') droppedClimbs += 1;
      else { replacedClimbs += 1; updated = true; }
    }).map((c) => ({ ...c, sessionId: id })).sort(byCreatedAsc);

    if (isMerge) {
      if (ls && !bs) keptLocalSessions += 1;
      else if (!ls && bs) addedSessions += 1;
      else if (updated) replacedSessions += 1;
    }
    resultSessions.push({ ...(bt > lt ? bs! : ls!), climbs });
  }

  const resSessionIds = idSet(resultSessions);
  if (!isMerge) {
    const localIds = idSet(localSessions);
    for (const s of resultSessions) {
      if (localIds.has(s.id)) { replacedSessions += 1; replacedClimbs += s.climbs.length; }
      else { addedSessions += 1; addedClimbs += s.climbs.length; }
    }
    for (const s of localSessions) {
      if (!resSessionIds.has(s.id)) { droppedSessions += 1; droppedClimbs += s.climbs.length; }
    }
  }

  const resultRouteSets = mergeItems(isMerge ? localSets : [], backupSets, tombOf('routeSets'), routeSetUpdatedAt);
  const resSetIds = idSet(resultRouteSets);
  let orphanRoutes = 0;
  const scopedBackup = backupRoutesRaw.filter((r) => resSetIds.has(r.routeSetId) || (resultTomb.routeSets[r.routeSetId] === undefined && (orphanRoutes += 1), false));
  const resultRoutes = mergeItems(isMerge ? localRoutes.filter((r) => resSetIds.has(r.routeSetId)) : [], scopedBackup, tombOf('routes'), routeUpdatedAt);
  const resRouteIds = idSet(resultRoutes);

  const keptVideos = current.videos.filter((v) => {
    const keep = shouldKeepLocalVideo(v, resSessionIds, resultTomb, mode);
    if (keep && isMerge) delete resultTomb.videos[v.id];
    return keep;
  });
  const keptVideoIds = idSet(keptVideos);
  const rawVideos = Array.isArray(obj?.videos) ? obj.videos : [];
  const counted = isMerge ? backupSessions : resultSessions;

  return {
    ok: true, mode, sessions: resultSessions, routeSets: resultRouteSets,
    routes: resultRoutes, tombstones: resultTomb, payload,
    summary: {
      mode, backupSessions: counted.length, backupClimbs: climbCount(counted),
      replacedSessions, replacedClimbs, addedSessions, addedClimbs,
      keptLocalSessions, keptLocalClimbs, droppedSessions, droppedClimbs,
      droppedVideos: current.videos.length - keptVideos.length,
      backupVideosIgnored: rawVideos.filter((v) => !v || typeof v !== 'object' || !isStr((v as { id?: unknown }).id) || !keptVideoIds.has((v as { id: string }).id)).length,
      duplicateSessions: 0, duplicateClimbs: 0,
      droppedRouteSets: countMissing(localSets, resSetIds),
      droppedRoutes: countMissing(localRoutes, resRouteIds),
      addedRouteSets: countMissing(resultRouteSets, idSet(localSets)),
      addedRoutes: countMissing(resultRoutes, idSet(localRoutes)),
      invalidRouteSets: rawSets.length - validSets.length,
      invalidRoutes: rawRoutes.length - validRoutes.length + orphanRoutes,
      hasRouteSets: rawSets.length > 0,
    },
  };
}

export interface ImportSnapshot {
  sessions: Session[];
  routeSets: RouteSet[];
  routes: Route[];
  videos: VideoClip[];
  activeSessionId: string | null;
  lastGrade: Grade;
  tombstones?: TombstoneMap;
}

export const takeImportSnapshot = (s: ImportSnapshot): ImportSnapshot => ({
  sessions: s.sessions, routeSets: s.routeSets, routes: s.routes,
  videos: s.videos, activeSessionId: s.activeSessionId, lastGrade: s.lastGrade,
  ...(s.tombstones ? { tombstones: s.tombstones } : {}),
});

const countText = (s: number, c: number) => [s > 0 ? `${s} 次攀岩` : '', c > 0 ? `${c} 条线路` : ''].filter(Boolean).join('、') || '0 条记录';

export interface ImportDiffLine { text: string; danger?: boolean }

export function importDiffLines(sum: ImportSummary): ImportDiffLine[] {
  const {
    mode, droppedSessions, droppedClimbs, droppedVideos, backupVideosIgnored,
    addedSessions, addedClimbs, keptLocalSessions, keptLocalClimbs, replacedSessions,
    droppedRouteSets, droppedRoutes, hasRouteSets, invalidRouteSets, invalidRoutes,
  } = sum;
  const lines: ImportDiffLine[] = [];
  const add = (text: string, danger?: boolean) => lines.push(danger ? { text, danger } : { text });
  const merge = mode === 'merge';
  const del = '将按备份里的删除记录移除';
  const rsPair = (a: number, b: number) => `${a} 个换线、${b} 条线路`;
  if (droppedSessions || droppedClimbs) add(`${merge ? del : '将丢弃你备份之后新记的'} ${countText(droppedSessions, droppedClimbs)}。`);
  if (droppedVideos) add(`另有 ${droppedVideos} 段视频的记录会失去归属,视频文件之后会被清理。`);
  if (backupVideosIgnored) add(`备份里带有 ${backupVideosIgnored} 段视频元数据,因不含视频文件已忽略。`);
  if (addedSessions || addedClimbs) add(`备份里有 ${countText(addedSessions, addedClimbs)} 会一起导入。`);
  if (merge && keptLocalSessions) add(`本机独有的 ${countText(keptLocalSessions, keptLocalClimbs)} 会保留。`);
  if (replacedSessions) add(`${replacedSessions} 次已有攀岩会被备份${merge ? '里较新的记录更新' : '里的记录替换'}。`);
  if (droppedRouteSets || droppedRoutes) {
    if (merge) add(`${del} ${rsPair(droppedRouteSets, droppedRoutes)}。`);
    else add(`${hasRouteSets ? '备份里的换线日历不全' : '备份里没有换线日历'},导入后你现在的 ${rsPair(droppedRouteSets, droppedRoutes)}会被清空。`, true);
  }
  if (invalidRouteSets || invalidRoutes) add(`文件里有 ${rsPair(invalidRouteSets, invalidRoutes)}结构不对,已跳过。`);
  return lines;
}

export const describeImportDiff = (sum: ImportSummary) => importDiffLines(sum).map((l) => l.text).join('');
