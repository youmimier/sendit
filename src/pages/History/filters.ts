import type { Session } from '@/types';
import { toYM } from '@/lib/date';
import { groupGymNames, normalizeGymName } from '@/lib/gym';

// 历史页（攀岩日记）的筛选与分组（纯函数，便于单测与性能优化）

export type HistoryFilter = 'all' | 'month' | 'flash' | 'v4';

export const HISTORY_FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'month', label: '本月' },
  { key: 'flash', label: '含 FLASH' },
  { key: 'v4', label: '含 V4+' },
];

export interface GymFilterOption {
  /** 归一后的岩馆分组键（normalizeGymName） */
  key: string;
  /** 该岩馆最常用的原始写法 */
  display: string;
  /** 该岩馆下的场次数 */
  count: number;
}

/** 取得单场记录用于筛选的归一岩馆键（无岩馆名返回空串） */
export function sessionGymKey(session: Pick<Session, 'gym'>): string {
  const raw = session.gym?.trim() ?? '';
  if (!raw) return '';
  return normalizeGymName(raw) || raw;
}

/**
 * 从场次中提取按岩馆归一后的筛选选项：
 * 按出现次数降序排列（同次数保留近期优先），默认最多保留 max 项，
 * 既满足真实用户按常去岩馆筛选，又保证上百场极限数据 60fps 渲染。
 */
export function extractGymFilters(sessions: Session[], max = 12): GymFilterOption[] {
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const grouped = groupGymNames(sorted.map((x) => x.gym ?? ''));
  if (grouped.length === 0) return [];

  const counts = new Map<string, number>();
  for (const s of sorted) {
    const key = sessionGymKey(s);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return grouped
    .map((g, idx) => ({ key: g.key, display: g.display, count: counts.get(g.key) ?? 0, idx }))
    .sort((a, b) => b.count - a.count || a.idx - b.idx)
    .slice(0, max)
    .map(({ key, display, count }) => ({ key, display, count }));
}

export function filterSessionsByGym(sessions: Session[], gymKey: string | null): Session[] {
  if (!gymKey) return sessions;
  return sessions.filter((s) => sessionGymKey(s) === gymKey);
}

/** 轻量本地搜索：同时匹配岩馆名、日期、场次备注、以及线路名/线路备注/V 级 */
export function filterSessionsByQuery(sessions: Session[], query: string): Session[] {
  const q = query.trim().toLowerCase();
  if (!q) return sessions;
  return sessions.filter((s) => {
    if ((s.gym ?? '').toLowerCase().includes(q)) return true;
    if ((s.note ?? '').toLowerCase().includes(q)) return true;
    if (s.date.toLowerCase().includes(q)) return true;
    return s.climbs.some(
      (c) =>
        (c.name ?? '').toLowerCase().includes(q)
        || (c.note ?? '').toLowerCase().includes(q)
        || `v${c.grade}`.includes(q),
    );
  });
}

export function filterSessions(sessions: Session[], filter: HistoryFilter, now: Date = new Date()): Session[] {
  switch (filter) {
    case 'month': {
      const ym = toYM(now);
      return sessions.filter((s) => toYM(s.date) === ym);
    }
    case 'flash':
      return sessions.filter((s) => s.climbs.some((c) => c.result === 'flash'));
    case 'v4':
      return sessions.filter((s) => s.climbs.some((c) => c.grade >= 4));
    default:
      return sessions;
  }
}

export interface MonthGroup {
  ym: string;
  sessions: Session[];
}

/** 按月份分组,月份与组内场次均按时间倒序 */
export function groupByMonth(sessions: Session[]): MonthGroup[] {
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const groups: MonthGroup[] = [];
  for (const s of sorted) {
    const ym = toYM(s.date);
    const last = groups[groups.length - 1];
    if (last && last.ym === ym) last.sessions.push(s);
    else groups.push({ ym, sessions: [s] });
  }
  return groups;
}
