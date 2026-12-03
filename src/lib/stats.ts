import type { Grade, Session } from '@/types';

// ⚠️ Phase 0 桩实现 —— 签名已冻结(docs/CONTRACTS.md §5),由 W3 实现真逻辑。
// 桩返回结构正确的"空"值,保证 W1/W4 可对着签名开发、不会崩。
// W3:只增不改签名;可以新增导出。

export interface Totals {
  sessions: number;
  climbs: number;
  sends: number; // 完攀 = send + flash
  flashes: number;
  attempts: number;
  sendRate: number; // 0–1
  flashRate: number; // 0–1
  hardestSend: Grade | null;
  hardestFlash: Grade | null;
}

export interface GradeBucket { grade: Grade; total: number; sends: number; flashes: number }

export interface MonthBucket {
  ym: string; // 'YYYY-MM'
  sessions: number;
  climbs: number;
  sends: number;
  flashes: number;
  sendRate: number;
  hardestSend: Grade | null;
}

export interface MonthStats extends Totals {
  ym: string;
  activeDays: number;
  /** 当月进馆日期 'YYYY-MM-DD'(去重、升序) */
  days: string[];
  bestDay: { date: string; climbs: number; sends: number } | null;
  /** 尝试次数最多且完攀的那条("钉子户"线路) */
  grindiest: { grade: Grade; attempts: number; date: string; name?: string } | null;
  gradeDist: GradeBucket[];
  prev: Totals | null; // 上月;上月无数据为 null
  /** 相对上月差值;上月无数据为 null */
  delta: { climbs: number; sendRate: number; sessions: number } | null;
}

export interface ProgressPoint { ym: string; hardestSend: Grade | null; sendRate: number }
export interface HeatCell { date: string; count: number }
export interface Streaks { currentWeeks: number; bestWeeks: number }

const emptyTotals = (): Totals => ({
  sessions: 0, climbs: 0, sends: 0, flashes: 0, attempts: 0,
  sendRate: 0, flashRate: 0, hardestSend: null, hardestFlash: null,
});

export function totals(_sessions: Session[]): Totals {
  return emptyTotals();
}

export function gradeDistribution(_sessions: Session[]): GradeBucket[] {
  return [];
}

export function monthlyBuckets(_sessions: Session[], _months = 6): MonthBucket[] {
  return [];
}

export function monthStats(_sessions: Session[], ym: string): MonthStats {
  return {
    ...emptyTotals(), ym, activeDays: 0, days: [], bestDay: null, grindiest: null,
    gradeDist: [], prev: null, delta: null,
  };
}

export function progressSeries(_sessions: Session[]): ProgressPoint[] {
  return [];
}

export function heatmap(_sessions: Session[], _days = 84): HeatCell[] {
  return [];
}

export function streaks(_sessions: Session[]): Streaks {
  return { currentWeeks: 0, bestWeeks: 0 };
}
