import type { Climb, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import { addDays, toDateStr, weekStart } from '@/lib/date';

/**
 * 表现评分引擎。纯函数,无副作用,不碰 store。
 * 公式方案与设计理由见 docs/handoff/v2-score-formula.md。
 *
 * 三层:单条(难度 × 结果)→ 单日(去重后前 N 条)→ 个人(近 N 周最好的 K 天平均)。
 * 所有可调数值集中在 SCORE_CONFIG,函数里不许出现魔法数字。
 */

export const SCORE_CONFIG = {
  /** 难度基础分,指数增长:V0=100 … V12=2500。调参直接改这里 */
  gradeBase: [100, 130, 170, 220, 290, 380, 500, 650, 850, 1100, 1450, 1900, 2500],
  gradeMin: 0,
  gradeMax: MAX_GRADE,

  /** Flash 唯一能拿满 */
  flashCoef: 1,
  /**
   * 完攀:max(floor, max − decay × log2(attempts)) → 2 次 0.83 … 6 次以上触底 0.65。
   * floor 0.65 是为了满足硬性质 P(见 score.test.ts):难一级的线哪怕磨到底,
   * 也不能低于低一级的两把完攀。代价是磨线惩罚只有 −22%,不再更狠。
   */
  sendCoefMax: 0.95,
  sendCoefDecay: 0.12,
  sendCoefFloor: 0.65,

  /** 未完成:与难度刻意弱相关,只给很小的努力分,防止「记一条 V12 没上去」白嫖 */
  projectBase: 12,
  projectPerGrade: 3,
  projectEffortSteps: [
    { minAttempts: 3, mul: 1.25 },
    { minAttempts: 5, mul: 1.5 },
  ],

  /** 一天最多计几条 */
  dailyClimbLimit: 5,
  /** 个人评分的回看窗口(周) */
  rollingWeeks: 8,
  /** 窗口内取最好的几天求平均 */
  ratingTopDays: 6,

  /**
   * 样本门槛,只按**窗口内的攀岩日数**判:
   * < minDays → 不给评分(none);minDays ~ officialDays → 暂估(provisional);≥ officialDays → 正式(official)。
   * 不再看「场次」——一天开几场由按日合并处理,不该影响评分可不可信。
   */
  ratingMinDays: 2,
  ratingOfficialDays: 3,

  attemptsMin: 1,
  attemptsMax: 999,
} as const;

// ===================== 归一化 =====================

function finite(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

/** grade → 0..12 的整数;非有限值返回 null(该条丢弃) */
export function normalizeGrade(grade: number): number | null {
  const v = finite(grade);
  if (v === null) return null;
  return Math.min(SCORE_CONFIG.gradeMax, Math.max(SCORE_CONFIG.gradeMin, Math.round(v)));
}

/** attempts → 1..999 的整数;非有限值当成 1 */
export function normalizeAttempts(attempts: number): number {
  const v = finite(attempts);
  if (v === null) return SCORE_CONFIG.attemptsMin;
  return Math.min(SCORE_CONFIG.attemptsMax, Math.max(SCORE_CONFIG.attemptsMin, Math.round(v)));
}

function gradeBase(grade: number): number {
  return SCORE_CONFIG.gradeBase[grade] ?? 0;
}

// ===================== 单条 =====================

/** 完攀系数:尝试越多越低,10 次以上触底。attempts 的边际收益在这里归零。 */
export function sendCoef(attempts: number): number {
  const a = Math.max(2, normalizeAttempts(attempts));
  const raw = SCORE_CONFIG.sendCoefMax - SCORE_CONFIG.sendCoefDecay * Math.log2(a);
  return Math.max(SCORE_CONFIG.sendCoefFloor, raw);
}

/** 未完成的努力系数,只有 3 档,再多也不涨 */
export function projectEffortMul(attempts: number): number {
  const a = normalizeAttempts(attempts);
  let mul = 1;
  for (const step of SCORE_CONFIG.projectEffortSteps) {
    if (a >= step.minAttempts) mul = step.mul;
  }
  return mul;
}

/** 一条线的得分。任何输入都返回 ≥ 0 的整数。 */
export function scoreClimb(c: Climb): number {
  const grade = normalizeGrade(c.grade);
  if (grade === null) return 0;
  const attempts = normalizeAttempts(c.attempts);

  let raw: number;
  if (c.result === 'flash') {
    raw = gradeBase(grade) * SCORE_CONFIG.flashCoef;
  } else if (c.result === 'send') {
    raw = gradeBase(grade) * sendCoef(attempts);
  } else if (c.result === 'project') {
    raw = (SCORE_CONFIG.projectBase + SCORE_CONFIG.projectPerGrade * grade) * projectEffortMul(attempts);
  } else {
    return 0;
  }
  return Math.round(Math.max(0, raw));
}

// ===================== 去重 =====================

/**
 * 同一条线的识别键:
 *   routeId > (难度 + 线路名) > (难度 + 岩点颜色) > 认不出来(返回 null,不去重)
 * 认不出来是已知漏洞:老数据没 routeId、也没填名字和颜色时,分不清是 5 条线还是 1 条线记了 5 遍。
 */
export function climbKey(c: Climb): string | null {
  const grade = normalizeGrade(c.grade);
  if (grade === null) return null;

  if (typeof c.routeId === 'string' && c.routeId.trim() !== '') return `route:${c.routeId}`;

  const name = typeof c.name === 'string' ? c.name.trim().toLowerCase() : '';
  if (name !== '') return `name:${grade}:${name}`;

  if (c.holdColor) return `color:${grade}:${c.holdColor}`;

  return null;
}

interface Scored {
  climb: Climb;
  score: number;
}

/** 同一条线只留分最高的一次;认不出来的条目原样保留 */
function dedupe(climbs: Climb[]): Scored[] {
  const best = new Map<string, Scored>();
  const rest: Scored[] = [];

  for (const c of climbs) {
    const score = scoreClimb(c);
    const key = climbKey(c);
    if (key === null) {
      rest.push({ climb: c, score });
      continue;
    }
    const prev = best.get(key);
    if (!prev || score > prev.score) best.set(key, { climb: c, score });
  }

  return [...best.values(), ...rest];
}

function topSum(scored: Scored[]): number {
  if (scored.length === 0) return 0;
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  return sorted.slice(0, SCORE_CONFIG.dailyClimbLimit).reduce((sum, x) => sum + x.score, 0);
}

/** 一组线的得分:去重 → 取前 N 条求和。**这是一天的口径**,不要拿它跨天合并。 */
export function scoreClimbs(climbs: Climb[]): number {
  return topSum(dedupe(climbs));
}

/** 单场分。给单次攀岩展示用,不参与个人评分 */
export function scoreSession(s: Session): number {
  return scoreClimbs(s.climbs);
}

/** 同一天的分(调用方保证 sessions 是同一天)。同一天开几场,口径一样 */
export function scoreDay(sessions: Session[]): number {
  return scoreClimbs(sessions.flatMap((s) => s.climbs));
}

// ===================== 按日聚合 =====================

function climbsByDate(sessions: Session[]): Map<string, Climb[]> {
  const byDate = new Map<string, Climb[]>();
  for (const s of sessions) {
    if (typeof s.date !== 'string' || !Array.isArray(s.climbs)) continue;
    const list = byDate.get(s.date);
    if (list) list.push(...s.climbs);
    else byDate.set(s.date, [...s.climbs]);
  }
  return byDate;
}

/** 每天的分,按日期升序。日内去重,不做跨天去重 */
export function dailyScores(sessions: Session[]): { date: string; score: number }[] {
  return [...climbsByDate(sessions).entries()]
    .filter(([, climbs]) => climbs.length > 0)
    .map(([date, climbs]) => ({ date, score: scoreClimbs(climbs) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// ===================== 个人评分 =====================

/** 样本够不够撑起一个评分 */
export type RatingConfidence = 'none' | 'provisional' | 'official';

export interface RatingSample {
  /**
   * 窗口内没有记录、或天数不足 ratingMinDays 时是 null,不是 0。
   * 天数为 minDays ~ officialDays 之间时是「暂估」,UI 要标出来,不能当正式分。
   */
  rating: number | null;
  /** 算出来的值,不受样本门槛屏蔽。给「暂估」展示、调参工具和测试用;别直接当正式评分 */
  value: number | null;
  /** 窗口内有效的攀岩日数 */
  days: number;
  confidence: RatingConfidence;
  windowStart: string;
  windowEnd: string;
}

/**
 * 窗口内同一条线只算一次(取分最高的那次)。
 * 线路不换难度就不变,重复完攀不产生新的难度信息 —— 挡「一条熟线刷一个月」。
 * 只对认得出是「同一条线」的记录生效(routeId / 难度+名字 / 难度+颜色)。
 * 被完全去空的日期直接不计入天数,而不是记 0 分(否则稀疏用户会被 0 分拉低)。
 */
function windowClimbs(sessions: Session[], windowStart: string, windowEnd: string): Map<string, Climb[]> {
  const inWindow = [...climbsByDate(sessions).entries()].filter(([date]) => date >= windowStart && date <= windowEnd);
  const bestByRoute = new Map<string, Scored>();

  for (const [, climbs] of inWindow) {
    for (const c of climbs) {
      const key = climbKey(c);
      if (key === null || !key.startsWith('route:')) continue;
      const score = scoreClimb(c);
      const prev = bestByRoute.get(key);
      if (!prev || score > prev.score) bestByRoute.set(key, { climb: c, score });
    }
  }

  const out = new Map<string, Climb[]>();
  for (const [date, climbs] of inWindow) {
    const kept: Climb[] = [];
    for (const c of climbs) {
      const key = climbKey(c);
      if (key !== null && key.startsWith('route:')) {
        if (bestByRoute.get(key)?.climb !== c) continue;
      }
      kept.push(c);
    }
    if (kept.length > 0) out.set(date, kept);
  }
  return out;
}

/** 以 endDate(含)为终点的滚动评分 */
export function ratingSample(sessions: Session[], endDate: string = toDateStr()): RatingSample {
  const windowEnd = endDate;
  const windowStart = addDays(windowEnd, -(SCORE_CONFIG.rollingWeeks * 7 - 1));

  const dayScores = [...windowClimbs(sessions, windowStart, windowEnd).values()]
    .map((climbs) => scoreClimbs(climbs))
    .sort((a, b) => b - a);

  const days = dayScores.length;
  const confidence: RatingConfidence =
    days >= SCORE_CONFIG.ratingOfficialDays ? 'official'
      : days >= SCORE_CONFIG.ratingMinDays ? 'provisional'
        : 'none';

  if (days === 0) {
    return { rating: null, value: null, days, confidence, windowStart, windowEnd };
  }

  const top = dayScores.slice(0, SCORE_CONFIG.ratingTopDays);
  const value = Math.round(top.reduce((s, x) => s + x, 0) / top.length);
  return {
    // 天数不够时不给数字:1 天的「评分」就是那天的日分,拿它当水平分会误导
    rating: confidence === 'none' ? null : value,
    value,
    days,
    confidence,
    windowStart,
    windowEnd,
  };
}

export function ratingAt(sessions: Session[], endDate: string = toDateStr()): number | null {
  return ratingSample(sessions, endDate).rating;
}

/** 近 weeks 周,每周一个点(以该周周日为窗口终点,不超过今天) */
export function ratingSeries(
  sessions: Session[],
  weeks: number = SCORE_CONFIG.rollingWeeks,
): { weekStart: string; rating: number | null }[] {
  const today = toDateStr();
  const thisWeek = weekStart(today);
  const count = Math.max(1, Math.round(weeks));
  const out: { weekStart: string; rating: number | null }[] = [];

  for (let i = count - 1; i >= 0; i -= 1) {
    const ws = addDays(thisWeek, -7 * i);
    const rawEnd = addDays(ws, 6);
    const wEnd = rawEnd < today ? rawEnd : today;
    out.push({ weekStart: ws, rating: ratingAt(sessions, wEnd) });
  }
  return out;
}

export function currentRating(sessions: Session[]): number | null {
  return ratingAt(sessions, toDateStr());
}

/** 样本等级:none 不给评分 / provisional 暂估 / official 正式 */
export function ratingConfidence(sessions: Session[], endDate: string = toDateStr()): RatingConfidence {
  return ratingSample(sessions, endDate).confidence;
}

/** 窗口内天数不足,连暂估都给不了 —— 页面走「再爬几次就能看出趋势」 */
export function isTooThin(sessions: Session[]): boolean {
  return ratingConfidence(sessions) === 'none';
}
