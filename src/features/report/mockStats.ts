import type { Session } from '@/types';
import type { MonthStats, GradeBucket, Totals } from '@/lib/stats';
import { daysInMonth } from '@/lib/date';

// ⚠️ W4 开发期临时 mock。src/lib/stats.ts 目前是 Phase 0 桩(永远返回空值),
// 战报/海报预览需要一份"写死但结构完整"的 MonthStats。
// W3 的 stats 合并到 main 后:git merge main → 把 statsSource.ts 里的 USE_MOCK_STATS 改成 false,
// 本文件即可删除(交接文档里已写明)。

const p2 = (n: number) => String(n).padStart(2, '0');

const emptyTotals = (): Totals => ({
  sessions: 0,
  climbs: 0,
  sends: 0,
  flashes: 0,
  attempts: 0,
  sendRate: 0,
  flashRate: 0,
  hardestSend: null,
  hardestFlash: null,
});

function emptyMonth(ym: string): MonthStats {
  return {
    ...emptyTotals(),
    ym,
    activeDays: 0,
    days: [],
    bestDay: null,
    grindiest: null,
    gradeDist: [],
    prev: null,
    delta: null,
  };
}

// 写死的一份"像模像样"的月度数据:9 次进场 / 57 条 / 完攀率 75% / 最高 V5 / 9 个 flash。
const GRADE_ROWS: [grade: number, total: number, sends: number, flashes: number][] = [
  [0, 2, 2, 1],
  [1, 4, 4, 2],
  [2, 9, 8, 3],
  [3, 12, 10, 2],
  [4, 11, 8, 1],
  [5, 10, 6, 0],
  [6, 6, 3, 0],
  [7, 3, 2, 0],
];

export function mockMonthStats(sessions: Session[], ym: string): MonthStats {
  const hasData = sessions.some((s) => s.date.slice(0, 7) === ym);
  if (!hasData) return emptyMonth(ym);

  const dim = daysInMonth(ym);
  const dayNums = [2, 5, 8, 11, 15, 18, 21, 26, 29].filter((d) => d <= dim);
  const days = dayNums.map((d) => `${ym}-${p2(d)}`);
  const sessionsCount = days.length; // 9

  const gradeDist: GradeBucket[] = GRADE_ROWS.map(([grade, total, sends, flashes]) => ({
    grade,
    total,
    sends,
    flashes,
  }));

  const climbs = gradeDist.reduce((n, g) => n + g.total, 0); // 57
  const sendsDone = gradeDist.reduce((n, g) => n + g.sends, 0); // 43
  const flashes = gradeDist.reduce((n, g) => n + g.flashes, 0); // 9

  const prev: Totals = {
    sessions: 7,
    climbs: 45,
    sends: 32,
    flashes: 6,
    attempts: 108,
    sendRate: 32 / 45,
    flashRate: 6 / 45,
    hardestSend: 4,
    hardestFlash: 4,
  };

  return {
    ym,
    sessions: sessionsCount,
    climbs,
    sends: sendsDone,
    flashes,
    attempts: 141,
    sendRate: sendsDone / climbs,
    flashRate: flashes / climbs,
    hardestSend: 5,
    hardestFlash: 4,
    activeDays: days.length,
    days,
    bestDay: { date: `${ym}-18`, climbs: 14, sends: 11 },
    grindiest: { grade: 5, attempts: 12, date: `${ym}-11`, name: '那条黄色的' },
    gradeDist,
    prev,
    delta: {
      climbs: climbs - prev.climbs,
      sendRate: sendsDone / climbs - prev.sendRate,
      sessions: sessionsCount - prev.sessions,
    },
  };
}
