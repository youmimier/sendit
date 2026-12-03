import type { Session } from '@/types';
import { monthStats as realMonthStats, type MonthStats } from '@/lib/stats';
import { mockMonthStats } from './mockStats';

/**
 * 真/假 stats 的唯一开关。
 *
 * src/lib/stats.ts 在 Phase 0 是桩(W3 实现)。开发期用 mockStats.ts 里的写死数据预览,
 * W3 的 stats 合并进 main 之后:
 *   1) git merge main
 *   2) 把下面的 USE_MOCK_STATS 改成 false
 *   3) 可以删掉 mockStats.ts
 */
export const USE_MOCK_STATS = true;

export function monthStatsFor(sessions: Session[], ym: string): MonthStats {
  return USE_MOCK_STATS ? mockMonthStats(sessions, ym) : realMonthStats(sessions, ym);
}
