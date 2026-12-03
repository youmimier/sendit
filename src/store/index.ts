import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Climb, ClimbResult, Grade, Session } from '@/types';
import { toDateStr } from '@/lib/date';
import { generateDemoSessions } from '@/lib/seed';

// Store 契约 —— 见 docs/CONTRACTS.md §4。冻结:只用不改。

export type NewClimb = Omit<Climb, 'id' | 'sessionId' | 'createdAt'>;

interface State {
  sessions: Session[]; // 按 startedAt 降序
  activeSessionId: string | null;
  lastGrade: Grade;

  startSession(init?: { date?: string; gym?: string }): string;
  endSession(id: string): void;
  addClimb(sessionId: string, c: NewClimb): Climb;
  updateClimb(sessionId: string, climbId: string, patch: Partial<Climb>): void;
  removeClimb(sessionId: string, climbId: string): void;
  updateSession(id: string, patch: Partial<Omit<Session, 'id' | 'climbs'>>): void;
  removeSession(id: string): void;
  createPastSession(date: string, gym?: string): string;
  exportJSON(): string;
  importJSON(json: string): { ok: boolean; error?: string };
  loadDemo(): void;
  clearAll(): void;
}

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** 强制不变量:flash⇒attempts=1;send⇒attempts≥2;project⇒attempts≥1 */
export function normalizeClimb<T extends { result: ClimbResult; attempts: number }>(c: T): T {
  let attempts = Math.max(1, Math.floor(c.attempts || 1));
  let result = c.result;
  if (result === 'flash') attempts = 1;
  else if (result === 'send') {
    if (attempts <= 1) { result = 'flash'; attempts = 1; } // 1 次完攀即 flash
  }
  return { ...c, result, attempts };
}

const byStartDesc = (a: Session, b: Session) => b.startedAt - a.startedAt;
const byCreatedAsc = (a: Climb, b: Climb) => a.createdAt - b.createdAt;

function activeOf(sessions: Session[]): string | null {
  return sessions.find((s) => !s.endedAt)?.id ?? null;
}

function isValidSession(s: any): s is Session {
  return s && typeof s.id === 'string' && typeof s.date === 'string' && typeof s.startedAt === 'number' && Array.isArray(s.climbs);
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      lastGrade: 2,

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
          return { sessions, activeSessionId: activeOf(sessions) };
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
        const { sessions, lastGrade } = get();
        return JSON.stringify({ app: 'sendit', version: 1, exportedAt: Date.now(), lastGrade, sessions }, null, 2);
      },

      importJSON(json) {
        try {
          const data = JSON.parse(json);
          const list = Array.isArray(data) ? data : data?.sessions;
          if (!Array.isArray(list) || !list.every(isValidSession)) return { ok: false, error: '文件格式不对:找不到有效的攀岩记录' };
          const sessions: Session[] = list
            .map((s: Session) => ({ ...s, climbs: s.climbs.map((c) => ({ ...normalizeClimb(c), sessionId: s.id })).sort(byCreatedAsc) }))
            .sort(byStartDesc);
          set({ sessions, activeSessionId: activeOf(sessions) });
          return { ok: true };
        } catch {
          return { ok: false, error: '不是合法的 JSON 文件' };
        }
      },

      loadDemo() {
        const sessions = generateDemoSessions();
        set({ sessions, activeSessionId: null, lastGrade: 3 });
      },

      clearAll() {
        set({ sessions: [], activeSessionId: null, lastGrade: 2 });
      },
    }),
    {
      name: 'sendit.v1',
      partialize: (s) => ({ sessions: s.sessions, activeSessionId: s.activeSessionId, lastGrade: s.lastGrade }),
    },
  ),
);

// 开发调试:控制台 window.__store.getState().loadDemo()
if (typeof window !== 'undefined') (window as any).__store = useStore;
