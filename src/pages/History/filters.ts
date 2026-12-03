import type { Session } from '@/types';
import { toYM } from '@/lib/date';

// 历史页的筛选与分组(纯函数,便于单测与性能优化)

export type HistoryFilter = 'all' | 'month' | 'flash' | 'v4';

export const HISTORY_FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'month', label: '本月' },
  { key: 'flash', label: '含 FLASH' },
  { key: 'v4', label: '含 V4+' },
];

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
