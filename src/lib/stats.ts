import type { Grade, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import { addDays, addMonths, currentYM, toDateStr, toYM, weekStart } from '@/lib/date';

// 统计引擎 —— docs/CONTRACTS.md §5。W3 实现,纯函数、可单测。
// 口径(详见 docs/handoff/w3.md):
// - 完攀(send)= send + flash;Flash 是完攀的子集
// - 分母为 0 时比率为 0(不返回 NaN)
// - 月份/周一律按本地时区;周以周一为起点
// - attempts 统计全部线路(含 project)的尝试次数之和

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

/** 完攀 = send 或 flash */
const isSend = (r: string) => r === 'send' || r === 'flash';

const attemptsOf = (n: number) => Math.max(1, Math.floor(Number.isFinite(n) ? n : 1));

/** 难度兜底:导入的脏数据可能是 null / NaN / 小数,统一成 0..MAX_GRADE 的整数 */
const gradeOf = (g: number) => {
  const n = Number.isFinite(g) ? Math.floor(g) : 0;
  return Math.max(0, Math.min(MAX_GRADE, n));
};

const allClimbs = (sessions: Session[]) => sessions.flatMap((s) => s.climbs);

/** 数据里出现的最晚月份;无数据为 null */
function latestDataYM(sessions: Session[]): string | null {
  let latest: string | null = null;
  for (const s of sessions) {
    const ym = toYM(s.date);
    if (latest === null || ym > latest) latest = ym;
  }
  return latest;
}

/** 'YYYY-MM' 升序比较(字符串比较即可,格式固定) */
const laterYM = (a: string, b: string) => (a > b ? a : b);

export function totals(sessions: Session[]): Totals {
  const climbs = allClimbs(sessions);
  let sends = 0, flashes = 0, attempts = 0;
  let hardestSend: Grade | null = null;
  let hardestFlash: Grade | null = null;

  for (const c of climbs) {
    attempts += attemptsOf(c.attempts);
    const grade = gradeOf(c.grade);
    if (c.result === 'flash') {
      flashes += 1;
      sends += 1;
      if (hardestFlash === null || grade > hardestFlash) hardestFlash = grade;
      if (hardestSend === null || grade > hardestSend) hardestSend = grade;
    } else if (c.result === 'send') {
      sends += 1;
      if (hardestSend === null || grade > hardestSend) hardestSend = grade;
    }
  }

  const n = climbs.length;
  return {
    sessions: sessions.length,
    climbs: n,
    sends,
    flashes,
    attempts,
    sendRate: n === 0 ? 0 : sends / n,
    flashRate: n === 0 ? 0 : flashes / n,
    hardestSend,
    hardestFlash,
  };
}

/** 0..数据中最大难度(含空档);无数据返回 [] */
export function gradeDistribution(sessions: Session[]): GradeBucket[] {
  const climbs = allClimbs(sessions);
  if (climbs.length === 0) return [];

  let maxGrade = 0;
  for (const c of climbs) {
    const grade = gradeOf(c.grade);
    if (grade > maxGrade) maxGrade = grade;
  }

  const buckets: GradeBucket[] = Array.from({ length: maxGrade + 1 }, (_, grade) => ({
    grade, total: 0, sends: 0, flashes: 0,
  }));

  for (const c of climbs) {
    const grade = Math.min(maxGrade, gradeOf(c.grade));
    const b = buckets[grade];
    b.total += 1;
    if (c.result === 'flash') { b.flashes += 1; b.sends += 1; }
    else if (c.result === 'send') b.sends += 1;
  }
  return buckets;
}

/**
 * 近 N 个月(升序,含空月)。结束月 = max(当前月, 数据最晚月),
 * 这样导入的旧数据不会落在视窗之外。
 */
export function monthlyBuckets(sessions: Session[], months = 6): MonthBucket[] {
  const n = Math.max(1, Math.floor(Number.isFinite(months) && months > 0 ? months : 1));
  const latest = latestDataYM(sessions);
  const endYM = latest ? laterYM(currentYM(), latest) : currentYM();

  const out: MonthBucket[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const ym = addMonths(endYM, -i);
    const inMonth = sessions.filter((s) => toYM(s.date) === ym);
    const t = totals(inMonth);
    out.push({
      ym,
      sessions: t.sessions,
      climbs: t.climbs,
      sends: t.sends,
      flashes: t.flashes,
      sendRate: t.sendRate,
      hardestSend: t.hardestSend,
    });
  }
  return out;
}

export function monthStats(sessions: Session[], ym: string): MonthStats {
  const inMonth = sessions.filter((s) => toYM(s.date) === ym);
  const t = totals(inMonth);

  // 每个日期的线路 / 完攀数
  const perDay = new Map<string, { climbs: number; sends: number }>();
  for (const s of inMonth) {
    const acc = perDay.get(s.date) ?? { climbs: 0, sends: 0 };
    acc.climbs += s.climbs.length;
    acc.sends += s.climbs.filter((c) => isSend(c.result)).length;
    perDay.set(s.date, acc);
  }

  const days = [...perDay.keys()].sort();
  let bestDay: MonthStats['bestDay'] = null;
  for (const date of days) {
    if ((perDay.get(date)?.climbs ?? 0) === 0) continue; // 空场次不算"最佳单日"
    const v = perDay.get(date)!;
    if (
      bestDay === null ||
      v.climbs > bestDay.climbs ||
      (v.climbs === bestDay.climbs && v.sends > bestDay.sends)
    ) {
      bestDay = { date, climbs: v.climbs, sends: v.sends };
    }
  }

  // 钉子户:完攀线路里尝试次数最多的一条。
  // 并列时显式取更晚的日期 —— 不能靠输入顺序(store 是按 startedAt 降序的,顺序反了结果就反了)
  let grindiest: MonthStats['grindiest'] = null;
  for (const s of inMonth) {
    for (const c of s.climbs) {
      if (!isSend(c.result)) continue;
      const attempts = attemptsOf(c.attempts);
      const better =
        grindiest === null ||
        attempts > grindiest.attempts ||
        (attempts === grindiest.attempts && s.date > grindiest.date);
      if (better) {
        grindiest = { grade: gradeOf(c.grade), attempts, date: s.date, ...(c.name ? { name: c.name } : {}) };
      }
    }
  }

  const prevYM = addMonths(ym, -1);
  const prevSessions = sessions.filter((s) => toYM(s.date) === prevYM);
  const prev = prevSessions.length > 0 ? totals(prevSessions) : null;

  return {
    ...t,
    ym,
    activeDays: days.length,
    days,
    bestDay,
    grindiest,
    gradeDist: gradeDistribution(inMonth),
    prev,
    delta: prev
      ? { climbs: t.climbs - prev.climbs, sendRate: t.sendRate - prev.sendRate, sessions: t.sessions - prev.sessions }
      : null,
  };
}

/** 最早数据月 → 最晚数据月,逐月连续(空月 hardestSend=null、sendRate=0);无数据返回 [] */
export function progressSeries(sessions: Session[]): ProgressPoint[] {
  if (sessions.length === 0) return [];

  const months = sessions.map((s) => toYM(s.date)).sort();
  const first = months[0];
  const last = months[months.length - 1];

  const out: ProgressPoint[] = [];
  for (let ym = first; ym <= last; ym = addMonths(ym, 1)) {
    const t = totals(sessions.filter((s) => toYM(s.date) === ym));
    out.push({ ym, hardestSend: t.hardestSend, sendRate: t.sendRate });
  }
  return out;
}

/** 近 N 天(升序,含今天),count = 当天记录的线路数 */
export function heatmap(sessions: Session[], days = 84): HeatCell[] {
  const n = Math.max(1, Math.floor(Number.isFinite(days) && days > 0 ? days : 1));

  const counts = new Map<string, number>();
  for (const s of sessions) {
    if (s.climbs.length === 0) continue;
    counts.set(s.date, (counts.get(s.date) ?? 0) + s.climbs.length);
  }

  const today = toDateStr();
  const out: HeatCell[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    out.push({ date, count: counts.get(date) ?? 0 });
  }
  return out;
}

/**
 * 周连击(周一为周起点,只统计有线路记录的周)。
 * 本周还没爬、上周有记录时,连击保持(按上周起算)。
 */
export function streaks(sessions: Session[]): Streaks {
  const weeks = new Set<string>();
  for (const s of sessions) {
    if (s.climbs.length === 0) continue;
    weeks.add(weekStart(s.date));
  }

  const thisWeek = weekStart(toDateStr());
  let cursor = weeks.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  let currentWeeks = 0;
  while (weeks.has(cursor)) {
    currentWeeks += 1;
    cursor = addDays(cursor, -7);
  }

  const sorted = [...weeks].sort();
  let bestWeeks = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of sorted) {
    run = prev !== null && addDays(prev, 7) === w ? run + 1 : 1;
    if (run > bestWeeks) bestWeeks = run;
    prev = w;
  }

  return { currentWeeks, bestWeeks: Math.max(bestWeeks, currentWeeks) };
}
