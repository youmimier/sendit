import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { reportStorageError } from '@/store';
import { getSportPlugin } from './registry';
import { createMultiSportWatchSample } from './watchParser';
import type {
  ActivitySource,
  ExtendedSportType,
  SportActivity,
  SportMetricsByType,
} from './types';
import type { WatchMetrics } from '@/types';

export interface NewSportActivity<T extends ExtendedSportType = ExtendedSportType> {
  sport: T;
  date: string;
  startedAt: number;
  endedAt: number;
  location?: string;
  note?: string;
  source: ActivitySource;
  sourceDetail?: string;
  watch?: WatchMetrics;
  videoIds?: string[];
  metrics: SportMetricsByType[T];
}

interface SportStoreState {
  activities: SportActivity[];
  /** 删除墓碑：id → deletedAt ms，用于多设备同步防复活 */
  tombstones: Record<string, number>;

  addActivity<T extends ExtendedSportType>(init: NewSportActivity<T>): SportActivity<T>;
  updateActivity(
    id: string,
    patch: Partial<Pick<SportActivity, 'date' | 'startedAt' | 'endedAt' | 'location' | 'note' | 'watch' | 'videoIds' | 'metrics'>>,
  ): void;
  removeActivity(id: string): void;
  linkVideo(activityId: string, videoId: string): void;
  unlinkVideo(activityId: string, videoId: string): void;
  mergeRemote(
    remoteActivities: SportActivity[],
    remoteTombstones?: Record<string, number>,
  ): { added: number; updated: number; deleted: number };
  loadDemoMultiSport(): void;
  clearAll(): void;
}

let seq = 0;
const now = () => Date.now();
const uid = () =>
  `act_${now().toString(36)}_${(seq++).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

const byStartDesc = (a: SportActivity, b: SportActivity) => b.startedAt - a.startedAt;

const safeStorage = {
  getItem: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('sendit:multisport-changed'));
    } catch (err) {
      reportStorageError('local', err);
    }
  },
  removeItem: (k: string) => {
    try {
      localStorage.removeItem(k);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('sendit:multisport-changed'));
    } catch {
      /* ignore */
    }
  },
};

export const MULTISPORT_STORAGE_KEY = 'sendit.multisport.v1';

export const useSportStore = create<SportStoreState>()(
  persist(
    (set) => ({
      activities: [],
      tombstones: {},

      addActivity(init) {
        const ts = now();
        const plugin = getSportPlugin(init.sport);
        const normalized = plugin.normalizeMetrics(init.metrics);
        const safeStart = Number.isFinite(init.startedAt) ? init.startedAt : ts - 1800_000;
        const safeEnd = Number.isFinite(init.endedAt) && init.endedAt > safeStart
          ? init.endedAt
          : safeStart + 1800_000;

        const record: SportActivity<typeof init.sport> = {
          id: uid(),
          sport: init.sport,
          date: init.date,
          startedAt: safeStart,
          endedAt: safeEnd,
          location: init.location?.trim().slice(0, 32) || undefined,
          note: init.note?.trim().slice(0, 120) || undefined,
          source: init.source,
          sourceDetail: init.sourceDetail?.trim().slice(0, 64) || undefined,
          watch: init.watch,
          videoIds: init.videoIds?.length ? [...new Set(init.videoIds)] : undefined,
          metrics: normalized,
          createdAt: ts,
          updatedAt: ts,
        };

        set((st) => ({
          activities: [record as SportActivity, ...st.activities].sort(byStartDesc),
        }));
        return record;
      },

      updateActivity(id, patch) {
        const ts = now();
        set((st) => ({
          activities: st.activities
            .map((act) => {
              if (act.id !== id) return act;
              const nextMetrics = patch.metrics
                ? getSportPlugin(act.sport).normalizeMetrics(patch.metrics as never)
                : act.metrics;
              return {
                ...act,
                ...patch,
                id: act.id,
                sport: act.sport,
                metrics: nextMetrics,
                updatedAt: ts,
              } as SportActivity;
            })
            .sort(byStartDesc),
        }));
      },

      removeActivity(id) {
        const ts = now();
        set((st) => {
          const hit = st.activities.some((a) => a.id === id);
          return {
            activities: st.activities.filter((a) => a.id !== id),
            tombstones: hit ? { ...st.tombstones, [id]: ts } : st.tombstones,
          };
        });
      },

      linkVideo(activityId, videoId) {
        const ts = now();
        set((st) => ({
          activities: st.activities.map((a) => {
            if (a.id !== activityId) return a;
            const prev = a.videoIds ?? [];
            if (prev.includes(videoId)) return a;
            return { ...a, videoIds: [...prev, videoId], updatedAt: ts };
          }),
        }));
      },

      unlinkVideo(activityId, videoId) {
        const ts = now();
        set((st) => ({
          activities: st.activities.map((a) => {
            if (a.id !== activityId || !a.videoIds) return a;
            const next = a.videoIds.filter((v) => v !== videoId);
            return { ...a, videoIds: next.length ? next : undefined, updatedAt: ts };
          }),
        }));
      },

      mergeRemote(remoteActivities, remoteTombstones = {}) {
        let added = 0;
        let updated = 0;
        let deleted = 0;

        set((st) => {
          const tomb: Record<string, number> = { ...st.tombstones };
          for (const [id, dts] of Object.entries(remoteTombstones)) {
            if (typeof dts === 'number' && (!tomb[id] || dts > tomb[id])) {
              tomb[id] = dts;
            }
          }

          const localMap = new Map(st.activities.map((a) => [a.id, a]));
          const remoteMap = new Map(remoteActivities.map((a) => [a.id, a]));
          const merged: SportActivity[] = [];

          for (const id of new Set([...localMap.keys(), ...remoteMap.keys()])) {
            const loc = localMap.get(id);
            const rem = remoteMap.get(id);
            const locTs = loc ? (loc.updatedAt ?? loc.createdAt) : -Infinity;
            const remTs = rem ? (rem.updatedAt ?? rem.createdAt) : -Infinity;
            const delTs = tomb[id];

            if (delTs !== undefined && delTs >= Math.max(locTs, remTs)) {
              if (loc) deleted += 1;
              continue;
            }
            if (delTs !== undefined) delete tomb[id];

            if (loc && rem) {
              if (remTs > locTs) {
                updated += 1;
                merged.push(rem);
              } else {
                merged.push(loc);
              }
            } else if (loc) {
              merged.push(loc);
            } else if (rem) {
              added += 1;
              merged.push(rem);
            }
          }

          return {
            activities: merged.sort(byStartDesc),
            tombstones: tomb,
          };
        });

        return { added, updated, deleted };
      },

      loadDemoMultiSport() {
        const samples = [
          { ...createMultiSportWatchSample('running', 'apple'), offsetDays: 1 },
          { ...createMultiSportWatchSample('fitness', 'apple'), offsetDays: 2 },
          { ...createMultiSportWatchSample('cycling', 'garmin'), offsetDays: 4 },
          { ...createMultiSportWatchSample('hiking', 'coros'), offsetDays: 6 },
          { ...createMultiSportWatchSample('swimming', 'huawei'), offsetDays: 8 },
        ];
        const ts = now();
        const seeded: SportActivity[] = samples.map((item, idx) => {
          const shift = item.offsetDays * 86400_000;
          const startedAt = item.startedAt - shift;
          const endedAt = item.endedAt - shift;
          const d = new Date(startedAt);
          const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return {
            id: `demo_ms_${item.sport}_${idx}`,
            sport: item.sport,
            date,
            startedAt,
            endedAt,
            location: item.location,
            note: item.note,
            source: item.source,
            sourceDetail: item.sourceDetail,
            watch: item.watch,
            metrics: item.metrics,
            createdAt: ts - shift,
            updatedAt: ts - shift,
          };
        });
        set((st) => {
          const existingIds = new Set(st.activities.map((a) => a.id));
          const fresh = seeded.filter((a) => !existingIds.has(a.id));
          return { activities: [...fresh, ...st.activities].sort(byStartDesc) };
        });
      },

      clearAll() {
        set({ activities: [], tombstones: {} });
      },
    }),
    {
      name: MULTISPORT_STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage),
    },
  ),
);
