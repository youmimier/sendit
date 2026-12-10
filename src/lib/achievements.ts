import type { Session } from '@/types';
import { addDays, weekStart } from '@/lib/date';
import { streaks } from '@/lib/stats';

// 成就徽章 —— docs/CONTRACTS.md §6。W3 实现。
// 口径与 stats.ts 一致:完攀 = send + flash;只统计已记录线路。

export interface BadgeDef {
  id: string;
  name: string; // 中文名
  en: string; // 英文名
  desc: string;
  /** 图标 key,对应 features/badges 内的 SVG */
  icon: string;
  tier: 'common' | 'rare' | 'epic';
  target: number;
  progress: (sessions: Session[]) => number;
  /** W3 新增(可选):推算解锁日期 'YYYY-MM-DD' */
  unlockedOn?: (sessions: Session[]) => string | null;
}

export interface BadgeState {
  def: BadgeDef;
  progress: number;
  unlocked: boolean;
  /** 推算出的解锁日期 'YYYY-MM-DD',W3 可选实现 */
  unlockedOn?: string;
}

const isSend = (r: string) => r === 'send' || r === 'flash';
const asc = (sessions: Session[]) => [...sessions].sort((a, b) => a.startedAt - b.startedAt);

const completions = (sessions: Session[]) =>
  sessions.flatMap((s) => s.climbs).filter((c) => isSend(c.result));

const sendsOf = (sessions: Session[]) => completions(sessions).length;
const flashesOf = (sessions: Session[]) =>
  sessions.flatMap((s) => s.climbs).filter((c) => c.result === 'flash').length;

const sendsAtLeast = (sessions: Session[], grade: number) =>
  completions(sessions).filter((c) => c.grade >= grade).length;

const maxPerSession = (sessions: Session[], pick: (s: Session) => number) =>
  sessions.reduce((m, s) => Math.max(m, pick(s)), 0);

const maxFlashInSession = (sessions: Session[]) =>
  maxPerSession(sessions, (s) => s.climbs.filter((c) => c.result === 'flash').length);

const maxSendInSession = (sessions: Session[]) =>
  maxPerSession(sessions, (s) => s.climbs.filter((c) => isSend(c.result)).length);

/** 尝试次数兜底:脏数据(NaN / 0 / 小数)按 1 计,避免一条坏数据把整枚徽章清零 */
const attemptsOf = (n: number) => Math.max(1, Math.floor(Number.isFinite(n) ? n : 1));

/** 完攀线路里最长的一次尝试次数(钉子户) */
const longestGrind = (sessions: Session[]) =>
  completions(sessions).reduce((m, c) => Math.max(m, attemptsOf(c.attempts)), 0);

const nightOwlSessions = (sessions: Session[]) =>
  sessions.filter((s) => new Date(s.startedAt).getHours() >= 21).length;

/** 累计达到 target 的日期(按 startedAt 升序) */
function cumDate(sessions: Session[], valueOf: (s: Session) => number, target: number): string | null {
  let acc = 0;
  for (const s of asc(sessions)) {
    acc += valueOf(s);
    if (acc >= target) return s.date;
  }
  return null;
}

/** 单场达到 target 的日期 */
function dayDate(sessions: Session[], valueOf: (s: Session) => number, target: number): string | null {
  for (const s of asc(sessions)) if (valueOf(s) >= target) return s.date;
  return null;
}

/** 连续 n 周达成的日期(取凑满那周最早的一天) */
function streakDate(sessions: Session[], n: number): string | null {
  const weekFirst = new Map<string, string>();
  for (const s of sessions) {
    if (s.climbs.length === 0) continue;
    const w = weekStart(s.date);
    const prev = weekFirst.get(w);
    if (!prev || s.date < prev) weekFirst.set(w, s.date);
  }
  let run = 0;
  let prev: string | null = null;
  for (const w of [...weekFirst.keys()].sort()) {
    run = prev !== null && addDays(prev, 7) === w ? run + 1 : 1;
    if (run >= n) return weekFirst.get(w)!;
    prev = w;
  }
  return null;
}

const firstNailDate = (sessions: Session[]): string | null => {
  for (const s of asc(sessions)) {
    if (s.climbs.some((c) => isSend(c.result) && attemptsOf(c.attempts) >= 10)) return s.date;
  }
  return null;
};

const firstNightOwlDate = (sessions: Session[]): string | null => {
  for (const s of asc(sessions)) if (new Date(s.startedAt).getHours() >= 21) return s.date;
  return null;
};

export const BADGES: BadgeDef[] = [
  {
    id: 'first-send',
    name: '初次登场',
    en: 'FIRST SEND',
    desc: '完成第一条线路。从这里开始。',
    icon: 'first',
    tier: 'common',
    target: 1,
    progress: sendsOf,
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result)).length, 1),
  },
  {
    id: 'flash-first',
    name: '闪电侠',
    en: 'FLASH!',
    desc: '第一条 Flash —— 看一眼就上去了。',
    icon: 'bolt',
    tier: 'common',
    target: 1,
    progress: flashesOf,
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => c.result === 'flash').length, 1),
  },
  {
    id: 'ten-deep',
    name: '十全十美',
    en: 'TEN DEEP',
    desc: '累计完攀 10 条线路。',
    icon: 'ten',
    tier: 'common',
    target: 10,
    progress: sendsOf,
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result)).length, 10),
  },
  {
    id: 'century',
    name: '百线斩',
    en: 'CENTURY',
    desc: '累计完攀 100 条线路。岩壁开始认识你了。',
    icon: 'century',
    tier: 'rare',
    target: 100,
    progress: sendsOf,
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result)).length, 100),
  },
  {
    id: 'regular',
    name: '常客',
    en: 'REGULAR',
    desc: '累计攀岩 10 次。前台已经不用问你的名字。',
    icon: 'regular',
    tier: 'common',
    target: 10,
    progress: (s) => s.length,
    unlockedOn: (s) => cumDate(s, () => 1, 10),
  },
  {
    id: 'local',
    name: '岩馆房东',
    en: 'LOCAL',
    desc: '累计攀岩 50 次。这块地板你有产权。',
    icon: 'local',
    tier: 'rare',
    target: 50,
    progress: (s) => s.length,
    unlockedOn: (s) => cumDate(s, () => 1, 50),
  },
  {
    id: 'v3-break',
    name: 'V3 突破',
    en: 'BREAK V3',
    desc: '完攀一条 V3。入门线毕业。',
    icon: 'v3',
    tier: 'common',
    target: 1,
    progress: (s) => sendsAtLeast(s, 3),
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result) && c.grade >= 3).length, 1),
  },
  {
    id: 'v5-break',
    name: 'V5 突破',
    en: 'BREAK V5',
    desc: '完攀一条 V5。开始有人问你 beta 了。',
    icon: 'v5',
    tier: 'rare',
    target: 1,
    progress: (s) => sendsAtLeast(s, 5),
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result) && c.grade >= 5).length, 1),
  },
  {
    id: 'v7-break',
    name: 'V7 突破',
    en: 'BREAK V7',
    desc: '完攀一条 V7。可以拍视频了。',
    icon: 'v7',
    tier: 'epic',
    target: 1,
    progress: (s) => sendsAtLeast(s, 7),
    unlockedOn: (s) => cumDate(s, (x) => x.climbs.filter((c) => isSend(c.result) && c.grade >= 7).length, 1),
  },
  {
    id: 'hat-trick',
    name: '闪电三连',
    en: 'FLASH ×3',
    desc: '单次攀岩里 Flash 三条线。',
    icon: 'hattrick',
    tier: 'rare',
    target: 3,
    progress: maxFlashInSession,
    unlockedOn: (s) => dayDate(s, (x) => x.climbs.filter((c) => c.result === 'flash').length, 3),
  },
  {
    id: 'never-quit',
    name: '钉子户',
    en: 'NEVER QUIT',
    desc: '同一条线磨了 10 次以上,终于完攀。',
    icon: 'nail',
    tier: 'rare',
    target: 10,
    progress: longestGrind,
    unlockedOn: firstNailDate,
  },
  {
    id: 'streak-4',
    name: '周周不缺席',
    en: 'STREAK-4',
    desc: '连续 4 周进馆。手感是练出来的。',
    icon: 'streak',
    tier: 'rare',
    target: 4,
    progress: (s) => streaks(s).bestWeeks,
    unlockedOn: (s) => streakDate(s, 4),
  },
  {
    id: 'send-fest',
    name: '一日十条',
    en: 'SEND-FEST',
    desc: '单次攀岩完攀 10 条线路。',
    icon: 'fest',
    tier: 'rare',
    target: 10,
    progress: maxSendInSession,
    unlockedOn: (s) => dayDate(s, (x) => x.climbs.filter((c) => isSend(c.result)).length, 10),
  },
  {
    id: 'night-owl',
    name: '夜猫子',
    en: 'NIGHT OWL',
    desc: '21 点之后还在岩馆。保安认识你了。',
    icon: 'night',
    tier: 'common',
    target: 1,
    progress: nightOwlSessions,
    unlockedOn: firstNightOwlDate,
  },
];

export function evaluate(sessions: Session[]): BadgeState[] {
  return BADGES.map((def) => {
    const progress = Math.max(0, def.progress(sessions) || 0);
    const unlocked = progress >= def.target;
    return {
      def,
      progress,
      unlocked,
      ...(unlocked && def.unlockedOn ? { unlockedOn: def.unlockedOn(sessions) ?? undefined } : {}),
    };
  });
}
