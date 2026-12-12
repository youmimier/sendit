import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Climb, ClimbResult, Grade, Route, RouteSet, Session, VideoClip, WatchMetrics } from '@/types';
import { isClimbFeel } from '@/types';
import { toDateStr } from '@/lib/date';
import { generateDemoSessions } from '@/lib/seed';
import {
  BACKUP_MAX_VERSION, emptyTombstones, normalizeTombstones, previewImport, shouldKeepLocalVideo,
  type ImportOptions, type ImportSummary, type TombstoneMap,
} from '@/lib/backup';
import { loadVideoMeta, saveVideoMeta, videoMetaSupported } from '@/lib/videoMeta';
import {
  computeWatchFingerprint,
  dedupeIncomingClimbs,
  findAutoVideoLinks,
  findWatchSyncConflict,
  mergeWatchMetrics,
  type IncomingWatchClimb,
} from '@/lib/watchSync';

export type NewClimb = Omit<Climb, 'id' | 'sessionId' | 'createdAt'>;

export interface WatchSyncResult {
  sessionId: string;
  status: 'created' | 'merged' | 'duplicate';
  addedClimbs: number;
  skippedClimbs: number;
  linkedVideos: number;
}

interface State {
  sessions: Session[];
  activeSessionId: string | null;
  lastGrade: Grade;
  routeSets: RouteSet[];
  routes: Route[];
  videos: VideoClip[];
  tombstones: TombstoneMap;
  videosReady: boolean;
  videosLoad: 'pending' | 'ok' | 'failed';

  startSession(init?: { date?: string; gym?: string }): string;
  endSession(id: string): void;
  addClimb(sessionId: string, c: NewClimb): Climb;
  updateClimb(sessionId: string, climbId: string, patch: Partial<Climb>): void;
  toggleClimbStar(sessionId: string, climbId: string): boolean;
  removeClimb(sessionId: string, climbId: string): void;
  updateSession(id: string, patch: Partial<Omit<Session, 'id' | 'climbs'>>): void;
  removeSession(id: string): void;
  createPastSession(date: string, gym?: string): string;
  importWatchSession(init: {
    date: string;
    startedAt: number;
    endedAt: number;
    gym?: string;
    note?: string;
    watch: WatchMetrics;
    climbs?: IncomingWatchClimb[];
  }): string;
  syncWatchSession(
    init: {
      date: string;
      startedAt: number;
      endedAt: number;
      gym?: string;
      note?: string;
      watch: WatchMetrics;
      climbs?: IncomingWatchClimb[];
    },
    options?: { strategy?: 'auto' | 'merge' | 'new'; targetSessionId?: string },
  ): WatchSyncResult;
  autoLinkSessionVideos(sessionId: string): number;
  exportJSON(): string;
  importJSON(json: string, options?: ImportOptions): { ok: boolean; error?: string; summary?: ImportSummary };
  loadDemo(): void;
  clearAll(): void;

  addRouteSet(init: Omit<RouteSet, 'id'>): RouteSet;
  updateRouteSet(id: string, patch: Partial<Omit<RouteSet, 'id'>>): void;
  removeRouteSet(id: string): void;
  addRoute(init: Omit<Route, 'id'>): Route;
  updateRoute(id: string, patch: Partial<Omit<Route, 'id' | 'routeSetId'>>): void;
  removeRoute(id: string): void;

  addVideo(v: Omit<VideoClip, 'createdAt'> & { createdAt?: number }): VideoClip;
  updateVideo(id: string, patch: Partial<Omit<VideoClip, 'id' | 'sessionId'>>): void;
  removeVideo(id: string): void;
}

let seq = 0;
const now = () => Date.now();
const uid = (p: string) => `${p}${now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const newVideoId = () => uid('v');

export function normalizeClimb<T extends { result: ClimbResult; attempts: number; feel?: unknown }>(c: T): T {
  let attempts = Math.max(1, Math.floor(c.attempts || 1));
  let result = c.result;
  if (result === 'flash') attempts = 1;
  else if (result === 'send' && attempts <= 1) { result = 'flash'; attempts = 1; }
  const next = { ...c, result, attempts } as Record<string, unknown>;
  if (isClimbFeel(c.feel)) next.feel = c.feel; else delete next.feel;
  return next as T;
}

const byStartDesc = (a: Session, b: Session) => b.startedAt - a.startedAt;
const byCreatedAsc = (a: Climb, b: Climb) => a.createdAt - b.createdAt;
const activeOf = (sessions: Session[]) => sessions.find((s) => !s.endedAt)?.id ?? null;
const bySetDateDesc = (a: RouteSet, b: RouteSet) => b.setDate.localeCompare(a.setDate);
const byVideoDesc = (a: VideoClip, b: VideoClip) => b.createdAt - a.createdAt;
const mapById = <T extends { id: string }>(arr: T[], id: string, fn: (x: T) => T) => arr.map((x) => (x.id === id ? fn(x) : x));
const emptyReset = (lastGrade: Grade) => ({ routeSets: [], routes: [], videos: [], tombstones: emptyTombstones(), activeSessionId: null, lastGrade });
const withoutId = <T extends { id: string }>(arr: T[], id: string) => arr.filter((x) => x.id !== id);

const addTomb = (prev: TombstoneMap | undefined, key: keyof TombstoneMap, id: string, ts: number, hit: boolean): TombstoneMap => {
  const base = prev ?? emptyTombstones();
  return hit ? { ...base, [key]: { ...base[key], [id]: ts } } : base;
};

function unlinkRoutes(sessions: Session[], gone: Set<string>, ts: number): Session[] {
  if (!gone.size) return sessions;
  return sessions.map((s) =>
    s.climbs.some((c) => c.routeId && gone.has(c.routeId))
      ? { ...s, updatedAt: ts, climbs: s.climbs.map((c) => (c.routeId && gone.has(c.routeId) ? { ...c, routeId: undefined, updatedAt: ts } : c)) }
      : s,
  );
}

export const STORAGE_ERROR_EVENT = 'sendit:storage-error';

export function reportStorageError(where: 'local' | 'video-meta', err: unknown) {
  if (typeof window === 'undefined') return;
  const name = (err as { name?: string } | null)?.name ?? '';
  window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, {
    detail: { where, quota: name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' },
  }));
}

const safeLocalStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch (err) { reportStorageError('local', err); } },
  removeItem: (k: string) => localStorage.removeItem(k),
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      lastGrade: 2,
      routeSets: [],
      routes: [],
      videos: [],
      tombstones: emptyTombstones(),
      videosReady: !videoMetaSupported(),
      videosLoad: videoMetaSupported() ? 'pending' : 'failed',

      startSession(init) {
        const { sessions, activeSessionId } = get();
        if (activeSessionId) return activeSessionId;
        const ts = now();
        const s: Session = { id: uid('s'), date: init?.date ?? toDateStr(new Date(ts)), startedAt: ts, updatedAt: ts, gym: init?.gym, climbs: [] };
        set({ sessions: [s, ...sessions].sort(byStartDesc), activeSessionId: s.id });
        return s.id;
      },

      endSession(id) {
        const ts = now();
        set((st) => {
          const sessions = mapById(st.sessions, id, (s) => (s.endedAt ? s : { ...s, endedAt: ts, updatedAt: ts }));
          return { sessions, activeSessionId: activeOf(sessions) };
        });
      },

      addClimb(sessionId, c) {
        const ts = now();
        const isSendResult = c.result === 'send' || c.result === 'flash';
        const id = uid('c');
        const climb: Climb = {
          ...normalizeClimb(c),
          id,
          sessionId,
          // 送掉项目线时自动取消标星，保留 projectKey 进入「送掉的线」；首次标星自动固化 projectKey
          starred: isSendResult && c.projectKey ? false : c.starred,
          projectKey: c.projectKey ?? (c.starred ? id : undefined),
          createdAt: ts,
          updatedAt: ts,
        };
        set((st) => {
          let sessions = mapById(st.sessions, sessionId, (s) => ({
            ...s,
            updatedAt: ts,
            climbs: [...s.climbs, climb].sort(byCreatedAsc),
          }));
          if (isSendResult && climb.projectKey) {
            const pKey = climb.projectKey;
            sessions = sessions.map((s) =>
              s.climbs.some((x) => x.id !== climb.id && (x.projectKey === pKey || x.id === pKey) && (x.starred || !x.projectKey))
                ? {
                    ...s,
                    updatedAt: ts,
                    climbs: s.climbs.map((x) =>
                      x.id !== climb.id && (x.projectKey === pKey || x.id === pKey)
                        ? { ...x, starred: false, projectKey: x.projectKey ?? pKey, updatedAt: ts }
                        : x,
                    ),
                  }
                : s,
            );
          }
          return { lastGrade: climb.grade, sessions };
        });
        return climb;
      },

      updateClimb(sessionId, climbId, patch) {
        const ts = now();
        set((st) => {
          let resolvedKey: string | undefined;
          let resolvedSent = false;
          let sessions = mapById(st.sessions, sessionId, (s) => ({
            ...s,
            updatedAt: ts,
            climbs: mapById(s.climbs, climbId, (c) => {
              const merged = normalizeClimb({ ...c, ...patch, id: c.id, sessionId: c.sessionId, updatedAt: ts });
              const isSendResult = merged.result === 'send' || merged.result === 'flash';
              if (isSendResult && (merged.projectKey || merged.starred)) {
                resolvedKey = merged.projectKey ?? merged.id;
                resolvedSent = true;
                return { ...merged, projectKey: resolvedKey, starred: false };
              }
              return merged;
            }).sort(byCreatedAsc),
          }));
          if (resolvedSent && resolvedKey) {
            const pKey = resolvedKey;
            sessions = sessions.map((s) =>
              s.climbs.some((x) => x.id !== climbId && (x.projectKey === pKey || x.id === pKey) && (x.starred || !x.projectKey))
                ? {
                    ...s,
                    updatedAt: ts,
                    climbs: s.climbs.map((x) =>
                      x.id !== climbId && (x.projectKey === pKey || x.id === pKey)
                        ? { ...x, starred: false, projectKey: x.projectKey ?? pKey, updatedAt: ts }
                        : x,
                    ),
                  }
                : s,
            );
          }
          return { sessions };
        });
      },

      toggleClimbStar(sessionId, climbId) {
        const ts = now();
        let nextStarred = false;
        set((st) => {
          const targetSession = st.sessions.find((s) => s.id === sessionId);
          const targetClimb = targetSession?.climbs.find((c) => c.id === climbId);
          if (!targetClimb) return st;
          nextStarred = !targetClimb.starred;
          const pKey = targetClimb.projectKey ?? targetClimb.id;
          return {
            sessions: st.sessions.map((s) => {
              const touches = s.id === sessionId || s.climbs.some((x) => x.projectKey === pKey || x.id === pKey);
              if (!touches) return s;
              return {
                ...s,
                updatedAt: ts,
                climbs: s.climbs.map((x) => {
                  if (x.id === climbId) {
                    return {
                      ...x,
                      starred: nextStarred,
                      projectKey: nextStarred ? pKey : x.projectKey,
                      updatedAt: ts,
                    };
                  }
                  if (!nextStarred && (x.projectKey === pKey || x.id === pKey) && x.starred) {
                    return { ...x, starred: false, updatedAt: ts };
                  }
                  return x;
                }),
              };
            }),
          };
        });
        return nextStarred;
      },

      removeClimb(sessionId, climbId) {
        const ts = now();
        set((st) => {
          const hit = st.sessions.some((s) => s.id === sessionId && s.climbs.some((c) => c.id === climbId));
          return {
            sessions: mapById(st.sessions, sessionId, (s) => ({ ...s, updatedAt: hit ? ts : s.updatedAt, climbs: withoutId(s.climbs, climbId) })),
            videos: st.videos.map((v) => (v.climbId === climbId ? { ...v, climbId: undefined, updatedAt: ts } : v)),
            tombstones: addTomb(st.tombstones, 'climbs', climbId, ts, hit),
          };
        });
      },

      updateSession(id, patch) {
        const ts = now();
        set((st) => {
          const sessions = mapById(st.sessions, id, (s) => ({ ...s, ...patch, id: s.id, climbs: s.climbs, updatedAt: ts })).sort(byStartDesc);
          return { sessions, activeSessionId: activeOf(sessions) };
        });
      },

      removeSession(id) {
        const ts = now();
        set((st) => {
          const hit = st.sessions.some((s) => s.id === id);
          const sessions = withoutId(st.sessions, id);
          let tomb = addTomb(st.tombstones, 'sessions', id, ts, hit);
          if (hit) {
            const videos = { ...tomb.videos };
            for (const v of st.videos) if (v.sessionId === id) videos[v.id] = ts;
            tomb = { ...tomb, videos };
          }
          return { sessions, videos: st.videos.filter((v) => v.sessionId !== id), activeSessionId: activeOf(sessions), tombstones: tomb };
        });
      },

      createPastSession(date, gym) {
        const [y, m, d] = date.split('-').map(Number);
        const startedAt = new Date(y, m - 1, d, 19, 0).getTime();
        const s: Session = { id: uid('s'), date, startedAt, endedAt: startedAt + 54e5, updatedAt: now(), gym, climbs: [] };
        set((st) => ({ sessions: [s, ...st.sessions].sort(byStartDesc) }));
        return s.id;
      },

      importWatchSession(init) {
        return get().syncWatchSession(init, { strategy: 'auto' }).sessionId;
      },

      syncWatchSession(init, options) {
        const ts = now();
        const safeStart = Number.isFinite(init.startedAt) ? init.startedAt : ts - 3600_000;
        const safeEnd = Number.isFinite(init.endedAt) && init.endedAt > safeStart ? init.endedAt : safeStart + 3600_000;
        const gymClean = init.gym?.trim() || undefined;
        const fp =
          init.watch.syncFingerprint ||
          computeWatchFingerprint({
            source: init.watch.source,
            startedAt: safeStart,
            endedAt: safeEnd,
            durationSec: init.watch.durationSec,
            gym: gymClean,
          });
        const watchData: WatchMetrics = { ...init.watch, syncFingerprint: fp };
        const strategy = options?.strategy ?? 'auto';
        const st0 = get();

        let target: Session | null = null;
        let conflictKind: 'duplicate' | 'overlap' | null = null;
        if (options?.targetSessionId) {
          target = st0.sessions.find((x) => x.id === options.targetSessionId) ?? null;
          conflictKind = target ? 'overlap' : null;
        } else if (strategy !== 'new') {
          const conflict = findWatchSyncConflict(st0.sessions, {
            date: init.date,
            startedAt: safeStart,
            endedAt: safeEnd,
            gym: gymClean,
            watch: watchData,
          });
          if (conflict) {
            target = conflict.session;
            conflictKind = conflict.kind;
          }
        }

        const rawClimbs = init.climbs ?? [];

        // 命中已有场次：执行幂等去重或智能合并（绝不产生重复场次与重复线路）
        if (target && (strategy === 'merge' || strategy === 'auto')) {
          const { unique, skipped } = dedupeIncomingClimbs(target.climbs, rawClimbs);
          const addedClimbsList: Climb[] = unique.map((c, idx) => {
            const norm = normalizeClimb(c);
            const id = uid('c');
            const isSendResult = norm.result === 'send' || norm.result === 'flash';
            return {
              ...norm,
              id,
              sessionId: target!.id,
              starred: isSendResult && c.projectKey ? false : c.starred,
              projectKey: c.projectKey ?? (c.starred ? id : undefined),
              createdAt: typeof c.createdAt === 'number' && Number.isFinite(c.createdAt) ? c.createdAt : safeStart + idx * 1000,
              updatedAt: ts,
            };
          });

          const mergedSession: Session = {
            ...target,
            gym: target.gym || gymClean,
            note: target.note || init.note?.trim() || undefined,
            startedAt: Math.min(target.startedAt, safeStart),
            endedAt: target.endedAt ? Math.max(target.endedAt, safeEnd) : safeEnd,
            watch: mergeWatchMetrics(target.watch, watchData),
            climbs: [...target.climbs, ...addedClimbsList].sort(byCreatedAsc),
            updatedAt: ts,
          };

          const videoLinks = findAutoVideoLinks(mergedSession, st0.videos);
          const linkMap = new Map(videoLinks.map((x) => [x.videoId, x.climbId]));

          set((st) => {
            const sessions = mapById(st.sessions, mergedSession.id, () => mergedSession).sort(byStartDesc);
            const videos =
              linkMap.size > 0
                ? st.videos.map((v) =>
                    linkMap.has(v.id) ? { ...v, climbId: linkMap.get(v.id), updatedAt: ts } : v,
                  )
                : st.videos;
            const lastGrade =
              addedClimbsList.length > 0 ? addedClimbsList[addedClimbsList.length - 1].grade : st.lastGrade;
            return { sessions, videos, lastGrade, activeSessionId: activeOf(sessions) };
          });

          const isPureDup = conflictKind === 'duplicate' && addedClimbsList.length === 0;
          return {
            sessionId: mergedSession.id,
            status: isPureDup ? 'duplicate' : 'merged',
            addedClimbs: addedClimbsList.length,
            skippedClimbs: skipped,
            linkedVideos: videoLinks.length,
          };
        }

        // 新建场次（同时对输入列表内部做一次去重，并自动关联同期无归属视频）
        const sid = uid('s');
        const { unique, skipped } = dedupeIncomingClimbs([], rawClimbs);
        const climbs: Climb[] = unique.map((c, idx) => {
          const norm = normalizeClimb(c);
          const id = uid('c');
          const isSendResult = norm.result === 'send' || norm.result === 'flash';
          return {
            ...norm,
            id,
            sessionId: sid,
            starred: isSendResult && c.projectKey ? false : c.starred,
            projectKey: c.projectKey ?? (c.starred ? id : undefined),
            createdAt: typeof c.createdAt === 'number' && Number.isFinite(c.createdAt) ? c.createdAt : safeStart + idx * 1000,
            updatedAt: ts,
          };
        });
        const lastGrade = climbs.length > 0 ? climbs[climbs.length - 1].grade : st0.lastGrade;
        const session: Session = {
          id: sid,
          date: init.date,
          startedAt: safeStart,
          endedAt: safeEnd,
          gym: gymClean,
          note: init.note?.trim() || undefined,
          watch: watchData,
          climbs,
          updatedAt: ts,
        };
        set((st) => ({
          sessions: [session, ...st.sessions].sort(byStartDesc),
          lastGrade,
        }));
        return {
          sessionId: sid,
          status: 'created',
          addedClimbs: climbs.length,
          skippedClimbs: skipped,
          linkedVideos: 0,
        };
      },

      autoLinkSessionVideos(sessionId) {
        const st = get();
        const session = st.sessions.find((s) => s.id === sessionId);
        if (!session) return 0;
        const links = findAutoVideoLinks(session, st.videos);
        if (links.length === 0) return 0;
        const ts = now();
        const linkMap = new Map(links.map((x) => [x.videoId, x.climbId]));
        set((curr) => ({
          videos: curr.videos.map((v) =>
            linkMap.has(v.id) ? { ...v, climbId: linkMap.get(v.id), updatedAt: ts } : v,
          ),
        }));
        return links.length;
      },

      exportJSON() {
        const { sessions, lastGrade, routeSets, routes, videos, tombstones } = get();
        return JSON.stringify({
          app: 'sendit', version: BACKUP_MAX_VERSION, exportedAt: now(), lastGrade,
          sessions, routeSets, routes,
          videos: videos.map(({ thumbDataUrl: _t, ...rest }) => rest),
          tombstones: tombstones ?? emptyTombstones(),
        }, null, 2);
      },

      importJSON(json, options) {
        const st = get();
        const preview = previewImport(json, st, options);
        if (!preview.ok) return { ok: false, error: preview.error };

        const { sessions: parsed, routeSets: parsedSets, routes, tombstones, summary, mode } = preview;
        const sessions: Session[] = parsed
          .map((s) => ({ ...s, climbs: s.climbs.map((c) => ({ ...normalizeClimb(c), sessionId: s.id })).sort(byCreatedAsc) }))
          .sort(byStartDesc);
        const ids = new Set(sessions.map((s) => s.id));
        const routeIds = new Set(routes.map((r) => r.id));
        const climbIds = new Map<string, Set<string>>();
        for (const s of sessions) {
          const cids = new Set<string>();
          for (const c of s.climbs) { cids.add(c.id); if (c.routeId && !routeIds.has(c.routeId)) delete c.routeId; }
          climbIds.set(s.id, cids);
        }
        const videos = st.videos
          .filter((v) => shouldKeepLocalVideo(v, ids, tombstones, mode))
          .map((v) => (v.climbId && !climbIds.get(v.sessionId)?.has(v.climbId) ? { ...v, climbId: undefined } : v));
        set({ sessions, routeSets: [...parsedSets].sort(bySetDateDesc), routes, videos, tombstones, activeSessionId: activeOf(sessions) });
        return { ok: true, summary };
      },

      loadDemo() {
        set({ ...emptyReset(3), sessions: generateDemoSessions() });
      },

      clearAll() {
        set({ ...emptyReset(2), sessions: [] });
      },

      addRouteSet(init) {
        const rs: RouteSet = { ...init, id: uid('rs'), updatedAt: now() };
        set((st) => ({ routeSets: [rs, ...st.routeSets].sort(bySetDateDesc) }));
        return rs;
      },

      updateRouteSet(id, patch) {
        const ts = now();
        set((st) => ({ routeSets: mapById(st.routeSets, id, (x) => ({ ...x, ...patch, id: x.id, updatedAt: ts })).sort(bySetDateDesc) }));
      },

      removeRouteSet(id) {
        const ts = now();
        set((st) => ({
          routeSets: withoutId(st.routeSets, id),
          routes: st.routes.filter((r) => r.routeSetId !== id),
          sessions: unlinkRoutes(st.sessions, new Set(st.routes.filter((r) => r.routeSetId === id).map((r) => r.id)), ts),
          tombstones: addTomb(st.tombstones, 'routeSets', id, ts, st.routeSets.some((x) => x.id === id)),
        }));
      },

      addRoute(init) {
        const r: Route = { ...init, id: uid('r'), updatedAt: now() };
        set((st) => ({ routes: [...st.routes, r] }));
        return r;
      },

      updateRoute(id, patch) {
        const ts = now();
        set((st) => ({ routes: mapById(st.routes, id, (r) => ({ ...r, ...patch, id: r.id, routeSetId: r.routeSetId, updatedAt: ts })) }));
      },

      removeRoute(id) {
        const ts = now();
        set((st) => ({
          routes: withoutId(st.routes, id),
          sessions: unlinkRoutes(st.sessions, new Set([id]), ts),
          tombstones: addTomb(st.tombstones, 'routes', id, ts, st.routes.some((r) => r.id === id)),
        }));
      },

      addVideo(v) {
        const ts = now();
        const clip: VideoClip = { ...v, createdAt: v.createdAt ?? ts, updatedAt: v.updatedAt ?? ts };
        set((st) => {
          const prev = st.tombstones ?? emptyTombstones();
          let tomb = prev;
          if (clip.id in prev.videos) {
            const { [clip.id]: _d, ...rest } = prev.videos;
            tomb = { ...prev, videos: rest };
          }
          return { videos: [clip, ...withoutId(st.videos, clip.id)].sort(byVideoDesc), tombstones: tomb };
        });
        return clip;
      },

      updateVideo(id, patch) {
        const ts = now();
        set((st) => ({ videos: mapById(st.videos, id, (v) => ({ ...v, ...patch, id: v.id, sessionId: v.sessionId, updatedAt: ts })) }));
      },

      removeVideo(id) {
        const ts = now();
        set((st) => ({
          videos: withoutId(st.videos, id),
          tombstones: addTomb(st.tombstones, 'videos', id, ts, st.videos.some((v) => v.id === id)),
        }));
      },
    }),
    {
      name: 'sendit.v1',
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => {
        const tomb: Record<string, Record<string, number>> = {};
        for (const [k, v] of Object.entries(s.tombstones)) if (Object.keys(v).length) tomb[k] = v;
        return {
          sessions: s.sessions, activeSessionId: s.activeSessionId, lastGrade: s.lastGrade,
          routeSets: s.routeSets, routes: s.routes, ...(Object.keys(tomb).length ? { tombstones: tomb } : {}),
        };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, tombstones: normalizeTombstones(p.tombstones) };
      },
    },
  ),
);

if (typeof window !== 'undefined' && videoMetaSupported()) {
  void loadVideoMeta().then((stored) => {
    const mem = useStore.getState().videos;
    const ids = new Set(mem.map((v) => v.id));
    const merged = [...mem, ...(stored ?? []).filter((v) => !ids.has(v.id))].sort(byVideoDesc);
    useStore.setState({ videos: merged, videosReady: true, videosLoad: stored === null ? 'failed' : 'ok' });
    let last = useStore.getState().videos;
    useStore.subscribe((st) => {
      if (st.videos === last) return;
      last = st.videos;
      saveVideoMeta(st.videos).catch((err) => reportStorageError('video-meta', err));
    });
    if (stored === null && mem.length > 0) saveVideoMeta(merged).catch((err) => reportStorageError('video-meta', err));
  });
}

if (typeof window !== 'undefined') (window as any).__store = useStore;
