import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Climb, ClimbResult, Grade, Route, RouteSet, Session, VideoClip } from '@/types';
import { isClimbFeel } from '@/types';
import { toDateStr } from '@/lib/date';
import { generateDemoSessions } from '@/lib/seed';
import { previewImport, type ImportSummary } from '@/lib/backup';
import { loadVideoMeta, saveVideoMeta, videoMetaSupported } from '@/lib/videoMeta';

// Store 契约 —— 见 docs/CONTRACTS.md §4。冻结:只用不改。

export type NewClimb = Omit<Climb, 'id' | 'sessionId' | 'createdAt'>;

interface State {
  sessions: Session[]; // 按 startedAt 降序
  activeSessionId: string | null;
  lastGrade: Grade;
  // —— V2 增补(只增不改)——
  routeSets: RouteSet[];
  routes: Route[];
  videos: VideoClip[]; // 仅元数据;文件本体在 IndexedDB,元数据本身也存 IndexedDB(不进 localStorage)
  /** videos 是否已从 IndexedDB 读回。false 时相册页应显示加载中,别当成「没有视频」 */
  videosReady: boolean;
  /**
   * 读回的结果:'pending' 还没读完;'ok' 读回成功(videos 为空就是真的没有);
   * 'failed' 读回失败(videos 为空不可信,**绝不能据此清理视频文件**)。
   */
  videosLoad: 'pending' | 'ok' | 'failed';

  startSession(init?: { date?: string; gym?: string }): string;
  endSession(id: string): void;
  addClimb(sessionId: string, c: NewClimb): Climb;
  updateClimb(sessionId: string, climbId: string, patch: Partial<Climb>): void;
  removeClimb(sessionId: string, climbId: string): void;
  updateSession(id: string, patch: Partial<Omit<Session, 'id' | 'climbs'>>): void;
  removeSession(id: string): void;
  createPastSession(date: string, gym?: string): string;
  exportJSON(): string;
  importJSON(json: string): { ok: boolean; error?: string; summary?: ImportSummary };
  loadDemo(): void;
  clearAll(): void;

  // —— V2:换线日历 ——
  addRouteSet(init: Omit<RouteSet, 'id'>): RouteSet;
  updateRouteSet(id: string, patch: Partial<Omit<RouteSet, 'id'>>): void;
  /** 级联:删掉它名下的 Route,并清掉 Climb 上指向这些 Route 的 routeId */
  removeRouteSet(id: string): void;
  addRoute(init: Omit<Route, 'id'>): Route;
  updateRoute(id: string, patch: Partial<Omit<Route, 'id' | 'routeSetId'>>): void;
  /** 级联:清掉 Climb 上的 routeId */
  removeRoute(id: string): void;

  // —— V2:视频元数据(文件本体由 lib/videoStore.ts 管;先写文件成功,再 addVideo) ——
  addVideo(v: Omit<VideoClip, 'createdAt'> & { createdAt?: number }): VideoClip;
  updateVideo(id: string, patch: Partial<Omit<VideoClip, 'id' | 'sessionId'>>): void;
  removeVideo(id: string): void;
}

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** 视频 id 要在写入 IndexedDB 之前就确定(文件和元数据共用同一个 id) */
export const newVideoId = () => uid('v');

/** 强制不变量:flash⇒attempts=1;send⇒attempts≥2;project⇒attempts≥1 */
export function normalizeClimb<T extends { result: ClimbResult; attempts: number; feel?: unknown }>(c: T): T {
  let attempts = Math.max(1, Math.floor(c.attempts || 1));
  let result = c.result;
  if (result === 'flash') attempts = 1;
  else if (result === 'send') {
    if (attempts <= 1) { result = 'flash'; attempts = 1; } // 1 次完攀即 flash
  }
  const next = { ...c, result, attempts } as Record<string, unknown>;
  // 体感:非法值直接删键(不猜大小写、不兜底默认值,默认值会凭空造样本);
  // 传 feel: undefined 同样走这一行,即「用户取消标注」,不需要额外 API
  if (isClimbFeel(c.feel)) next.feel = c.feel;
  else delete next.feel;
  return next as T;
}

const byStartDesc = (a: Session, b: Session) => b.startedAt - a.startedAt;
const byCreatedAsc = (a: Climb, b: Climb) => a.createdAt - b.createdAt;

function activeOf(sessions: Session[]): string | null {
  return sessions.find((s) => !s.endedAt)?.id ?? null;
}

const bySetDateDesc = (a: RouteSet, b: RouteSet) => b.setDate.localeCompare(a.setDate);
const byVideoDesc = (a: VideoClip, b: VideoClip) => b.createdAt - a.createdAt;

function unlinkRoutes(sessions: Session[], gone: Set<string>): Session[] {
  if (gone.size === 0) return sessions;
  return sessions.map((s) =>
    s.climbs.some((c) => c.routeId && gone.has(c.routeId))
      ? { ...s, climbs: s.climbs.map((c) => (c.routeId && gone.has(c.routeId) ? { ...c, routeId: undefined } : c)) }
      : s,
  );
}

function isValidRouteSet(x: any): x is RouteSet {
  return x && typeof x.id === 'string' && typeof x.gym === 'string' && typeof x.setDate === 'string';
}
function isValidRoute(x: any): x is Route {
  return x && typeof x.id === 'string' && typeof x.routeSetId === 'string' && typeof x.label === 'string' && typeof x.grade === 'number';
}

/** localStorage / IndexedDB 写失败时广播,AppShell 监听并提示用户去导出备份 */
export const STORAGE_ERROR_EVENT = 'sendit:storage-error';

export function reportStorageError(where: 'local' | 'video-meta', err: unknown) {
  if (typeof window === 'undefined') return;
  const name = (err as { name?: string } | null)?.name ?? '';
  const quota = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
  window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { where, quota } }));
}

/** 包一层 localStorage:写失败不抛(否则 zustand 会静默吞掉),改为广播事件 */
const safeLocalStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch (err) {
      reportStorageError('local', err);
    }
  },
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
      videosReady: !videoMetaSupported(),
      videosLoad: videoMetaSupported() ? 'pending' : 'failed',

      startSession(init) {
        const { sessions, activeSessionId } = get();
        if (activeSessionId) return activeSessionId;
        const now = Date.now();
        const s: Session = {
          id: uid('s'),
          date: init?.date ?? toDateStr(new Date(now)),
          startedAt: now,
          gym: init?.gym,
          climbs: [],
        };
        set({ sessions: [s, ...sessions].sort(byStartDesc), activeSessionId: s.id });
        return s.id;
      },

      endSession(id) {
        set((st) => {
          const sessions = st.sessions.map((s) => (s.id === id && !s.endedAt ? { ...s, endedAt: Date.now() } : s));
          return { sessions, activeSessionId: activeOf(sessions) };
        });
      },

      addClimb(sessionId, c) {
        const climb: Climb = { ...normalizeClimb(c), id: uid('c'), sessionId, createdAt: Date.now() };
        set((st) => ({
          lastGrade: climb.grade,
          sessions: st.sessions.map((s) =>
            s.id === sessionId ? { ...s, climbs: [...s.climbs, climb].sort(byCreatedAsc) } : s,
          ),
        }));
        return climb;
      },

      updateClimb(sessionId, climbId, patch) {
        set((st) => ({
          sessions: st.sessions.map((s) =>
            s.id !== sessionId
              ? s
              : {
                  ...s,
                  climbs: s.climbs
                    .map((c) => (c.id === climbId ? normalizeClimb({ ...c, ...patch, id: c.id, sessionId: c.sessionId }) : c))
                    .sort(byCreatedAsc),
                },
          ),
        }));
      },

      removeClimb(sessionId, climbId) {
        set((st) => ({
          sessions: st.sessions.map((s) =>
            s.id === sessionId ? { ...s, climbs: s.climbs.filter((c) => c.id !== climbId) } : s,
          ),
          // 视频保留在这次攀岩里,只是不再挂到已删除的线路上
          videos: st.videos.map((v) => (v.climbId === climbId ? { ...v, climbId: undefined } : v)),
        }));
      },

      updateSession(id, patch) {
        set((st) => {
          const sessions = st.sessions.map((s) => (s.id === id ? { ...s, ...patch, id: s.id, climbs: s.climbs } : s));
          return { sessions: sessions.sort(byStartDesc), activeSessionId: activeOf(sessions) };
        });
      },

      removeSession(id) {
        set((st) => {
          const sessions = st.sessions.filter((s) => s.id !== id);
          // 级联:这次攀岩的视频元数据一并删除(IndexedDB 里的文件由 videoStore 孤儿清理回收)
          return { sessions, videos: st.videos.filter((v) => v.sessionId !== id), activeSessionId: activeOf(sessions) };
        });
      },

      createPastSession(date, gym) {
        const [y, m, d] = date.split('-').map(Number);
        const startedAt = new Date(y, m - 1, d, 19, 0).getTime();
        const s: Session = { id: uid('s'), date, startedAt, endedAt: startedAt + 90 * 60 * 1000, gym, climbs: [] };
        set((st) => ({ sessions: [s, ...st.sessions].sort(byStartDesc) }));
        return s.id;
      },

      exportJSON() {
        const { sessions, lastGrade, routeSets, routes, videos } = get();
        // version 2 = V2 增补。videos 只有元数据,不含视频文件本体(太大),恢复时见 importJSON
        // 备份里的 videos 去掉封面(thumbDataUrl):200 条封面约 1MB,而导入时本来就不从文件恢复视频
        const videosLite = videos.map(({ thumbDataUrl: _t, ...rest }) => rest);
        return JSON.stringify(
          { app: 'sendit', version: 2, exportedAt: Date.now(), lastGrade, sessions, routeSets, routes, videos: videosLite },
          null, 2,
        );
      },

      importJSON(json) {
        // 解析/版本/去重/差异都在 previewImport 里算,和确认弹窗共用同一套逻辑。
        // 版本比当前新 → 拒绝(避免旧代码把新字段截断);缺失或 1/2 照常导入。
        const preview = previewImport(json, { sessions: get().sessions, videos: get().videos });
        if (!preview.ok) return { ok: false, error: preview.error };
        const { sessions: parsed, payload, summary } = preview;

        const sessions: Session[] = parsed
          .map((s) => ({ ...s, climbs: s.climbs.map((c) => ({ ...normalizeClimb(c), sessionId: s.id })).sort(byCreatedAsc) }))
          .sort(byStartDesc);
        const ids = new Set(sessions.map((s) => s.id));
        // 换线数据:文件里有就覆盖,没有(v1 老文件)视为空。结构不对的条目直接丢弃
        const data = payload;
        const rawSets: unknown[] = !Array.isArray(data) && Array.isArray((data as { routeSets?: unknown })?.routeSets)
          ? (data as { routeSets: unknown[] }).routeSets : [];
        const rawRoutes: unknown[] = !Array.isArray(data) && Array.isArray((data as { routes?: unknown })?.routes)
          ? (data as { routes: unknown[] }).routes : [];
        const routeSets = rawSets.filter(isValidRouteSet);
        const setIds = new Set(routeSets.map((x) => x.id));
        const routes = rawRoutes.filter(isValidRoute).filter((r) => setIds.has(r.routeSetId));
        const routeIds = new Set(routes.map((r) => r.id));
        // Climb.routeId 指向不存在的线路 → 清掉,避免悬空引用
        for (const s of sessions) for (const c of s.climbs) if (c.routeId && !routeIds.has(c.routeId)) delete c.routeId;
        // 视频文件不在备份里:不从文件恢复 videos。只保留"本机现有、且所属攀岩仍在"的元数据,
        // 这样同一台上恢复备份,视频还能回看;换手机则视频不会回来(设置页必须写明)
        const videos = get().videos.filter((v) => ids.has(v.sessionId));
        set({ sessions, routeSets, routes, videos, activeSessionId: activeOf(sessions) });
        return { ok: true, summary };
      },

      loadDemo() {
        const sessions = generateDemoSessions();
        // 演示数据只有 Session;换线与视频清空(视频文件由 videoStore 孤儿清理回收)
        set({ sessions, routeSets: [], routes: [], videos: [], activeSessionId: null, lastGrade: 3 });
      },

      clearAll() {
        set({ sessions: [], routeSets: [], routes: [], videos: [], activeSessionId: null, lastGrade: 2 });
      },

      addRouteSet(init) {
        const rs: RouteSet = { ...init, id: uid('rs') };
        set((st) => ({ routeSets: [rs, ...st.routeSets].sort(bySetDateDesc) }));
        return rs;
      },

      updateRouteSet(id, patch) {
        set((st) => ({
          routeSets: st.routeSets.map((x) => (x.id === id ? { ...x, ...patch, id: x.id } : x)).sort(bySetDateDesc),
        }));
      },

      removeRouteSet(id) {
        set((st) => {
          const gone = new Set(st.routes.filter((r) => r.routeSetId === id).map((r) => r.id));
          return {
            routeSets: st.routeSets.filter((x) => x.id !== id),
            routes: st.routes.filter((r) => r.routeSetId !== id),
            sessions: unlinkRoutes(st.sessions, gone),
          };
        });
      },

      addRoute(init) {
        const r: Route = { ...init, id: uid('r') };
        set((st) => ({ routes: [...st.routes, r] }));
        return r;
      },

      updateRoute(id, patch) {
        set((st) => ({ routes: st.routes.map((r) => (r.id === id ? { ...r, ...patch, id: r.id, routeSetId: r.routeSetId } : r)) }));
      },

      removeRoute(id) {
        set((st) => ({ routes: st.routes.filter((r) => r.id !== id), sessions: unlinkRoutes(st.sessions, new Set([id])) }));
      },

      addVideo(v) {
        const clip: VideoClip = { ...v, createdAt: v.createdAt ?? Date.now() };
        set((st) => ({ videos: [clip, ...st.videos.filter((x) => x.id !== clip.id)].sort(byVideoDesc) }));
        return clip;
      },

      updateVideo(id, patch) {
        set((st) => ({ videos: st.videos.map((v) => (v.id === id ? { ...v, ...patch, id: v.id, sessionId: v.sessionId } : v)) }));
      },

      removeVideo(id) {
        set((st) => ({ videos: st.videos.filter((v) => v.id !== id) }));
      },
    }),
    {
      name: 'sendit.v1',
      storage: createJSONStorage(() => safeLocalStorage),
      // 老用户本地没有 routeSets/routes:persist 合并时保留初始值 [],无需迁移。
      // videos 不在这里:它走 IndexedDB(见文件末尾的 hydrate / subscribe)
      partialize: (s) => ({
        sessions: s.sessions, activeSessionId: s.activeSessionId, lastGrade: s.lastGrade,
        routeSets: s.routeSets, routes: s.routes,
      }),
    },
  ),
);

// ---- 视频元数据:IndexedDB 持久化 ----
// 启动时异步读回;读回前不写(避免用空数组覆盖掉库里的数据)。
// 兼容旧的 v2-dev 构建:若 localStorage 里残留 videos,会被 persist 合并进来,读回后按 id 并集再写入 IndexedDB。
if (typeof window !== 'undefined' && videoMetaSupported()) {
  void loadVideoMeta().then((stored) => {
    const mem = useStore.getState().videos;
    const ids = new Set(mem.map((v) => v.id));
    const merged = [...mem, ...(stored ?? []).filter((v) => !ids.has(v.id))].sort(byVideoDesc);
    useStore.setState({ videos: merged, videosReady: true, videosLoad: stored === null ? 'failed' : 'ok' });
    // 读回之后才开始监听变化并落盘
    let last = useStore.getState().videos;
    useStore.subscribe((st) => {
      if (st.videos === last) return;
      last = st.videos;
      saveVideoMeta(st.videos).catch((err) => reportStorageError('video-meta', err));
    });
    if (stored === null && mem.length > 0) saveVideoMeta(merged).catch((err) => reportStorageError('video-meta', err));
  });
}

// 开发调试:控制台 window.__store.getState().loadDemo()
if (typeof window !== 'undefined') (window as any).__store = useStore;
