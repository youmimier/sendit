// 换线日历 · 纯逻辑(无 React、无 store)。契约见 docs/CONTRACTS.md §10。
//
// 几条硬规矩,单测里都锁住了:
// 1. 成绩等级与 store 的 normalizeClimb 不变量一致:flash=1 次;send≥2;project=未完成。
// 2. 读取侧永不抛异常:脏数据(拆线早于上墙、日期写坏)会被标记( suspect )并按最保守的方式解读,
//    数据本身不动 —— 改不改由界面决定。
// 3. 「在墙上」= 已经上墙(不是未来批次)且没拆、或者拆线日还没到。拆线当天仍算在墙上
//    (那天才拆),所以用 >= 判断。

import type { Climb, ClimbResult, Grade, HoldColor, Route, RouteSet, Session } from '@/types';
import { addDays, daysInMonth, parseDate, splitYM, toDateStr } from '@/lib/date';

/** 成绩好坏排序:flash > send > project;null = 没爬过 */
export const RESULT_RANK: Record<ClimbResult, number> = { flash: 3, send: 2, project: 1 };

export const RESULT_LABEL: Record<ClimbResult, string> = {
  flash: 'FLASH',
  send: '完攀',
  project: '未完',
};

export type BestResult = ClimbResult | null;

const DAY_MS = 24 * 60 * 60 * 1000;

/* ============================== 日期工具 ============================== */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 严格的 'YYYY-MM-DD'(2025-02-30 这种也判非法) */
export function isValidDateStr(s: unknown): s is string {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** a → b 相差多少天(b 晚于 a 为正)。用四舍五入抵消夏令时的 23/25 小时日 */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / DAY_MS);
}

export function todayStr(): string {
  return toDateStr();
}

/* ============================== 批次合法性 ============================== */

export interface RouteSetCheck {
  ok: boolean;
  /** 第一条错误,直接可以显示给用户 */
  error?: string;
}

/**
 * 写入前的校验。**输入非法时拒绝**,不自动改写用户的输入。
 * 读取老数据时用 effectiveTeardown() 兜底,两者分工不同。
 */
export function checkRouteSet(input: { setDate?: string; teardownDate?: string; gym?: string }): RouteSetCheck {
  if (!input.gym || !input.gym.trim()) return { ok: false, error: '先说清楚是哪家岩馆' };
  if (!isValidDateStr(input.setDate)) return { ok: false, error: '上墙日期要写成年-月-日' };
  const td = input.teardownDate;
  if (td !== undefined && td !== '') {
    if (!isValidDateStr(td)) return { ok: false, error: '拆线日期要写成年-月-日' };
    if (td < input.setDate!) return { ok: false, error: '拆线日期不能早于上墙日期' };
  }
  return { ok: true };
}

export interface EffectiveTeardown {
  /** 归整后的拆线日;undefined = 还在墙上 */
  date?: string;
  /** 数据有问题(日期写坏 / 拆线早于上墙),读取时已按最保守方式纠正 */
  suspect: boolean;
  /** 一句话说明,给详情页显示 */
  note?: string;
}

/**
 * 读取侧纠正:
 * - 日期写坏 → 当作没填拆线日(仍算在墙上),并标记 suspect
 * - 拆线早于上墙 → 收成「当天上墙当天拆」的 0 天批次,并标记 suspect
 */
export function effectiveTeardown(rs: Pick<RouteSet, 'setDate' | 'teardownDate'>): EffectiveTeardown {
  const td = rs.teardownDate;
  if (td === undefined || td === '') return { date: undefined, suspect: false };
  if (!isValidDateStr(td)) return { date: undefined, suspect: true, note: '拆线日期写坏了,先按「还在墙上」算' };
  if (!isValidDateStr(rs.setDate)) return { date: undefined, suspect: true, note: '上墙日期写坏了,先按「还在墙上」算' };
  if (td < rs.setDate) return { date: rs.setDate, suspect: true, note: '拆线日期早于上墙日期,已按当天拆线处理' };
  return { date: td, suspect: false };
}

/* ============================== 线路进度 ============================== */

export interface RouteProgress {
  routeId: string;
  label: string;
  grade: Grade;
  holdColor?: HoldColor;
  /** 爬过几次(攀爬记录条数,不是尝试次数) */
  times: number;
  /** 累计尝试次数 */
  attempts: number;
  /** 最好成绩;null = 没爬过 */
  best: BestResult;
  /** 第一次拿到最好成绩那天 */
  bestDate: string | null;
  /** 最近一次爬这条线的日期 */
  lastDate: string | null;
  /** 最近一次爬这条线的攀岩记录 id(详情页可跳) */
  lastSessionId: string | null;
}

interface ClimbHit {
  climb: Climb;
  date: string;
  sessionId: string;
}

/** 把 sessions 里带 routeId 的攀爬按线路聚起来 */
function indexClimbs(sessions: Session[]): Map<string, ClimbHit[]> {
  const map = new Map<string, ClimbHit[]>();
  for (const s of sessions) {
    for (const c of s.climbs) {
      if (!c.routeId) continue;
      const list = map.get(c.routeId);
      const hit = { climb: c, date: s.date, sessionId: s.id };
      if (list) list.push(hit);
      else map.set(c.routeId, [hit]);
    }
  }
  return map;
}

/**
 * 每条线路爬过几次、最好成绩。
 * 同一线路爬多次取最好成绩;同等级成绩取**第一次**达成的日期(「你哪天第一次上去的」)。
 * routes 里每条都会出现,没爬过的 times=0 / best=null。
 */
export function routeProgress(sessions: Session[], routes: Route[]): RouteProgress[] {
  const index = indexClimbs(sessions);
  return routes.map((r) => {
    const hits = index.get(r.id) ?? [];
    let best: BestResult = null;
    let bestDate: string | null = null;
    let lastDate: string | null = null;
    let lastSessionId: string | null = null;
    let attempts = 0;
    for (const h of hits) {
      attempts += Math.max(1, h.climb.attempts || 1);
      const rank = RESULT_RANK[h.climb.result] ?? 0;
      if (best === null || rank > RESULT_RANK[best] || (rank === RESULT_RANK[best] && bestDate && h.date < bestDate)) {
        best = h.climb.result;
        bestDate = h.date;
      }
      if (!lastDate || h.date > lastDate) {
        lastDate = h.date;
        lastSessionId = h.sessionId;
      }
    }
    return {
      routeId: r.id,
      label: r.label,
      grade: r.grade,
      holdColor: r.holdColor,
      times: hits.length,
      attempts,
      best,
      bestDate,
      lastDate,
      lastSessionId,
    };
  });
}

/** 单条线路的进度(列表里逐条算太浪费,批量请用 routeProgress) */
export function progressOf(progress: RouteProgress[], routeId: string): RouteProgress | undefined {
  return progress.find((p) => p.routeId === routeId);
}

/* ============================== 批次进度 ============================== */

export interface SetProgress {
  /** 这批共几条线路 */
  total: number;
  /** 完攀(含 FLASH)的线路数 */
  sent: number;
  /** FLASH 的线路数 */
  flashed: number;
  /** 至少爬过一次的线路数 */
  touched: number;
  /** 累计尝试次数 */
  attempts: number;
}

/** 这一批共 N 条,完攀 M 条,FLASH K 条。routes 传全量即可,内部按 routeSetId 过滤。 */
export function setProgress(routeSet: Pick<RouteSet, 'id'>, routes: Route[], sessions: Session[]): SetProgress {
  const mine = routes.filter((r) => r.routeSetId === routeSet.id);
  let sent = 0;
  let flashed = 0;
  let touched = 0;
  let attempts = 0;
  for (const p of routeProgress(sessions, mine)) {
    attempts += p.attempts;
    if (p.times > 0) touched += 1;
    if (p.best === 'flash') flashed += 1;
    if (p.best === 'flash' || p.best === 'send') sent += 1;
  }
  return { total: mine.length, sent, flashed, touched, attempts };
}

/* ============================== 墙的状态 ============================== */

export interface WallBatch {
  set: RouteSet;
  /** 已经上墙多少天;未来批次为 0 */
  daysOnWall: number;
  /** 距预计拆线还有几天;null = 没填预计拆线日 */
  daysLeft: number | null;
  /** 今天在这面墙上 */
  onWall: boolean;
  /** 还没到上墙日 */
  future: boolean;
  /** 数据有问题(见 effectiveTeardown) */
  suspect: boolean;
}

export interface WallGroup {
  /** gym + wall 合成的主键 */
  key: string;
  gym: string;
  wall: string | null;
  /** 墙上最新的一批;没有 = null */
  current: WallBatch | null;
  /** 墙上所有批次(正常只有 1 个;数据没标拆线时可能叠着好几个) */
  onWall: WallBatch[];
  /** 这面墙的全部批次,按上墙日期降序 */
  batches: WallBatch[];
}

export const wallKey = (gym: string, wall?: string) => `${gym}\u0000${wall ?? ''}`;

/** 单个批次现在是否在墙上 */
export function isOnWall(rs: Pick<RouteSet, 'setDate' | 'teardownDate'>, today: string = todayStr()): boolean {
  if (!isValidDateStr(rs.setDate) || rs.setDate > today) return false;
  const td = effectiveTeardown(rs).date;
  return td === undefined || td >= today;
}

function toWallBatch(rs: RouteSet, today: string): WallBatch {
  const eff = effectiveTeardown(rs);
  const future = isValidDateStr(rs.setDate) && rs.setDate > today;
  const daysOnWall = future || !isValidDateStr(rs.setDate) ? 0 : Math.max(0, daysBetween(rs.setDate, today));
  const daysLeft = eff.date === undefined ? null : daysBetween(today, eff.date);
  return { set: rs, daysOnWall, daysLeft, onWall: isOnWall(rs, today), future, suspect: eff.suspect };
}

/**
 * 每个「岩馆 + 墙」当前是哪一批、上墙多少天、哪些批次还在墙上。
 * 排序:还在墙上的墙在前,然后按岩馆 / 墙名。
 */
export function wallStatus(routeSets: RouteSet[], today: string = todayStr()): WallGroup[] {
  const groups = new Map<string, RouteSet[]>();
  for (const rs of routeSets) {
    const key = wallKey(rs.gym, rs.wall);
    const list = groups.get(key);
    if (list) list.push(rs);
    else groups.set(key, [rs]);
  }
  const out: WallGroup[] = [];
  for (const [key, list] of groups) {
    const batches = list
      .slice()
      .sort((a, b) => b.setDate.localeCompare(a.setDate))
      .map((rs) => toWallBatch(rs, today));
    const onWall = batches.filter((b) => b.onWall);
    out.push({
      key,
      gym: list[0].gym,
      wall: list[0].wall ?? null,
      current: onWall[0] ?? null,
      onWall,
      batches,
    });
  }
  return out.sort((a, b) => {
    if ((a.current !== null) !== (b.current !== null)) return a.current ? -1 : 1;
    return a.key.localeCompare(b.key);
  });
}

/**
 * 这批数据里哪个字段有问题。给「修正日期」用:打开表单时直接聚焦到该改的那个框。
 * 拆线早于上墙时两个日期本身都合法,按最常见的笔误场景指向拆线日期
 * (表单两个框都会预填、都还能改)。
 */
export function suspectField(rs: Pick<RouteSet, 'setDate' | 'teardownDate'>): 'setDate' | 'teardownDate' | null {
  if (!isValidDateStr(rs.setDate)) return 'setDate';
  const td = rs.teardownDate;
  if (td !== undefined && td !== '') {
    if (!isValidDateStr(td)) return 'teardownDate';
    if (td < rs.setDate) return 'teardownDate';
  }
  return null;
}

export interface OverlapFixItem {
  set: RouteSet;
  /** 建议的拆线日:新一批上墙的前一天;不会早于这批自己的上墙日(否则 checkRouteSet 会拦) */
  teardownDate: string;
}

/**
 * 同一面墙上有 ≥2 批都没标拆线(「忘了标拆线」)。
 * 给出把旧的几批标成已拆的方案:拆线日 = 最新一批上墙日的前一天。
 * 返回 null = 没有问题。
 */
export function overlapFix(group: WallGroup): OverlapFixItem[] | null {
  const live = group.onWall;
  if (live.length < 2) return null;
  const newest = live[0].set;
  const before = addDays(newest.setDate, -1);
  return live.slice(1).map((b) => ({
    set: b.set,
    teardownDate: before < b.set.setDate ? b.set.setDate : before,
  }));
}

/** 墙上现在还有什么:给 RoutePicker 和「加线路」用 */
export function availableRoutes(
  routeSets: RouteSet[],
  routes: Route[],
  today: string = todayStr(),
): { route: Route; set: RouteSet }[] {
  const live = new Map(routeSets.filter((rs) => isOnWall(rs, today)).map((rs) => [rs.id, rs]));
  return routes
    .filter((r) => live.has(r.routeSetId))
    .map((r) => ({ route: r, set: live.get(r.routeSetId)! }))
    .sort((a, b) => b.route.grade - a.route.grade || a.route.label.localeCompare(b.route.label));
}

/* ============================== 日历 ============================== */

export interface DayMark {
  date: string;
  /** 那天上墙的批次 */
  sets: RouteSet[];
  /** 那天拆线的批次 */
  teardowns: RouteSet[];
  /** 那天去爬的记录 id */
  sessionIds: string[];
  /** 那天一共爬了几条 */
  climbs: number;
}

/** 某个月的每一天有什么(固定 daysInMonth 个,没有标记的日子也在) */
export function monthMarks(ym: string, routeSets: RouteSet[], sessions: Session[]): DayMark[] {
  const [year, month] = [splitYM(ym).year, splitYM(ym).month];
  const days = daysInMonth(ym);
  const out: DayMark[] = Array.from({ length: days }, (_, i) => ({
    date: `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
    sets: [],
    teardowns: [],
    sessionIds: [],
    climbs: 0,
  }));
  const at = (date: string) => (date.slice(0, 7) === ym ? out[Number(date.slice(8, 10)) - 1] : undefined);
  for (const rs of routeSets) {
    if (isValidDateStr(rs.setDate)) at(rs.setDate)?.sets.push(rs);
    const td = effectiveTeardown(rs).date;
    if (td) at(td)?.teardowns.push(rs);
  }
  for (const s of sessions) {
    const d = at(s.date);
    if (!d) continue;
    d.sessionIds.push(s.id);
    d.climbs += s.climbs.length;
  }
  return out;
}

/** 换线 + 攀岩出现过的月份,降序 */
export function activeMonths(routeSets: RouteSet[], sessions: Session[]): string[] {
  const set = new Set<string>();
  for (const rs of routeSets) if (isValidDateStr(rs.setDate)) set.add(rs.setDate.slice(0, 7));
  for (const s of sessions) if (/^\d{4}-\d{2}/.test(s.date)) set.add(s.date.slice(0, 7));
  return [...set].sort((a, b) => b.localeCompare(a));
}

/**
 * 月视图格子:周一开头,前后补 null 填满整周。
 * 返回长度是 7 的倍数,直接铺进 CSS Grid 就行。
 */
export function monthGrid(ym: string): (string | null)[] {
  const first = `${ym}-01`;
  const lead = (parseDate(first).getDay() + 6) % 7; // 周一 = 0
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  const days = daysInMonth(ym);
  for (let i = 1; i <= days; i += 1) cells.push(`${ym}-${String(i).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
