import type { Climb, Grade, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import { addDays, weekStart } from '@/lib/date';
import { normalizeGymName } from '@/lib/gym';
import { normalizeAttempts, normalizeGrade, scoreSession } from '@/lib/score';

export interface YearMonthBucket {
  month: number; // 1..12
  ym: string; // 'YYYY-MM'
  sessions: number;
  climbs: number;
  sends: number;
  flashes: number;
  hardestSend: Grade | null;
  avgScore: number | null;
}

export interface YearBreakthrough {
  grade: Grade;
  date: string;
  gym: string;
  isAllTimePB: boolean;
}

export interface YearTopGym {
  name: string;
  sessions: number;
  climbs: number;
  share: number; // 0..1
}

export interface YearGrindiest {
  grade: Grade;
  attempts: number;
  date: string;
  gym: string;
  sessionId: string;
}

export interface YearBestSession {
  id: string;
  date: string;
  gym: string;
  climbs: number;
  sends: number;
  score: number;
}

export interface YearStats {
  year: number;
  sessions: number;
  climbs: number;
  sends: number;
  flashes: number;
  attempts: number;
  sendRate: number;
  flashRate: number;
  hardestSend: Grade | null;
  hardestFlash: Grade | null;
  activeMonths: number;
  monthly: YearMonthBucket[];
  breakthroughs: YearBreakthrough[];
  topGym: YearTopGym | null;
  uniqueGyms: number;
  bestStreakWeeks: number;
  grindiest: YearGrindiest | null;
  bestMonth: YearMonthBucket | null;
  bestSession: YearBestSession | null;
  /** <5 次进馆显示简版，不硬凑 7 张卡（PRODUCT-V5 §4.2） */
  isCompact: boolean;
  personaTitle: string;
  personaSubtitle: string;
}

function clampGrade(raw: number): Grade | null {
  const n = normalizeGrade(raw);
  if (n === null) return null;
  return Math.max(0, Math.min(MAX_GRADE, n)) as Grade;
}

function isSend(c: Climb): boolean {
  return c.result === 'send' || c.result === 'flash';
}

function longestWeekStreak(dates: string[]): number {
  const weeks = new Set<string>();
  for (const d of dates) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) weeks.add(weekStart(d));
  }
  if (weeks.size === 0) return 0;
  const sorted = [...weeks].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (addDays(sorted[i - 1], 7) === sorted[i]) {
      cur += 1;
      if (cur > best) best = cur;
    } else {
      cur = 1;
    }
  }
  return best;
}

function pickPersona(stat: {
  sessions: number;
  sends: number;
  flashRate: number;
  hardestSend: Grade | null;
  bestStreakWeeks: number;
  uniqueGyms: number;
}): { title: string; subtitle: string } {
  if (stat.sessions === 0) {
    return { title: '蓄力待发', subtitle: '这一年还没留下记录，下一面墙见' };
  }
  if (stat.hardestSend !== null && stat.hardestSend >= 7) {
    return { title: '岩壁破壁者', subtitle: '把高难线一条条收入囊中，指力与决心双拉满' };
  }
  if (stat.flashRate >= 0.45 && stat.sends >= 10) {
    return { title: '一把过闪电手', subtitle: '读线精准、出手果断，半数完攀一把拿下' };
  }
  if (stat.bestStreakWeeks >= 8) {
    return { title: '永不停爬星人', subtitle: '连续打卡不停歇，自律是你最硬的岩点' };
  }
  if (stat.uniqueGyms >= 4) {
    return { title: '城市巡馆猎人', subtitle: '串遍多座岩馆，每面新墙都有你的镁粉印' };
  }
  if (stat.sessions >= 20) {
    return { title: '岩馆常驻主角', subtitle: '高频上墙稳定输出，每一次跌落都在蓄力' };
  }
  return { title: '快乐上墙选手', subtitle: '享受每一次腾空与抓停，进步正在悄悄发生' };
}

/** 列出记录里出现过的年份（降序），至少包含当前年 */
export function availableYears(sessions: Session[], fallbackYear = new Date().getFullYear()): number[] {
  const set = new Set<number>([fallbackYear]);
  for (const s of sessions) {
    const y = Number(s.date.slice(0, 4));
    if (Number.isInteger(y) && y >= 2000 && y <= 2100) set.add(y);
  }
  return [...set].sort((a, b) => b - a);
}

/** 计算指定年份的完整年度报告数据（纯函数，无副作用） */
export function yearStats(sessions: Session[], year: number): YearStats {
  const prefix = `${year}-`;
  // 历史先于该年的最高完攀，用于标记 isAllTimePB
  let priorHardest: Grade | null = null;
  for (const s of sessions) {
    if (s.date.slice(0, 4) < String(year)) {
      for (const c of s.climbs) {
        if (!isSend(c)) continue;
        const g = clampGrade(c.grade);
        if (g !== null && (priorHardest === null || g > priorHardest)) {
          priorHardest = g;
        }
      }
    }
  }

  const yearSessions = sessions
    .filter((s) => s.date.startsWith(prefix))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);

  const monthly: YearMonthBucket[] = Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    return {
      month,
      ym,
      sessions: 0,
      climbs: 0,
      sends: 0,
      flashes: 0,
      hardestSend: null,
      avgScore: null,
    };
  });
  const monthScores: number[][] = Array.from({ length: 12 }, () => []);

  let climbs = 0;
  let sends = 0;
  let flashes = 0;
  let attempts = 0;
  let hardestSend: Grade | null = null;
  let hardestFlash: Grade | null = null;
  let runningYearHardest: Grade | null = null;
  const breakthroughs: YearBreakthrough[] = [];
  let grindiest: YearGrindiest | null = null;
  let bestSession: YearBestSession | null = null;
  const climbDates: string[] = [];

  // 岩馆归一聚合
  const gymGroups = new Map<string, { sessions: number; climbs: number; names: Map<string, number> }>();

  for (const s of yearSessions) {
    const mIdx = Number(s.date.slice(5, 7)) - 1;
    const bucket = mIdx >= 0 && mIdx < 12 ? monthly[mIdx] : null;
    if (bucket) bucket.sessions += 1;

    const sScore = scoreSession(s);
    if (bucket && s.climbs.length > 0) monthScores[mIdx].push(sScore);

    let sSends = 0;
    if (s.climbs.length > 0) climbDates.push(s.date);

    const rawGym = (s.gym ?? '').trim();
    if (rawGym) {
      const key = normalizeGymName(rawGym) || rawGym;
      const entry = gymGroups.get(key) ?? { sessions: 0, climbs: 0, names: new Map<string, number>() };
      entry.sessions += 1;
      entry.climbs += s.climbs.length;
      entry.names.set(rawGym, (entry.names.get(rawGym) ?? 0) + 1);
      gymGroups.set(key, entry);
    }

    for (const c of s.climbs) {
      const g = clampGrade(c.grade);
      const att = normalizeAttempts(c.attempts);
      climbs += 1;
      attempts += att;
      if (bucket) bucket.climbs += 1;

      if (isSend(c)) {
        sends += 1;
        sSends += 1;
        if (bucket) bucket.sends += 1;
        if (c.result === 'flash') {
          flashes += 1;
          if (bucket) bucket.flashes += 1;
          if (g !== null && (hardestFlash === null || g > hardestFlash)) {
            hardestFlash = g;
          }
        }
        if (g !== null) {
          if (hardestSend === null || g > hardestSend) hardestSend = g;
          if (bucket && (bucket.hardestSend === null || g > bucket.hardestSend)) {
            bucket.hardestSend = g;
          }
          if (runningYearHardest === null || g > runningYearHardest) {
            runningYearHardest = g;
            const isAllTimePB = priorHardest === null || g > priorHardest;
            breakthroughs.push({
              grade: g,
              date: s.date,
              gym: rawGym || '未命名岩馆',
              isAllTimePB,
            });
          }
          // 最磨的一条完攀（优先尝试次数多，其次难度高，再次日期较晚）
          if (
            !grindiest
            || att > grindiest.attempts
            || (att === grindiest.attempts && g > grindiest.grade)
            || (att === grindiest.attempts && g === grindiest.grade && s.date >= grindiest.date)
          ) {
            grindiest = {
              grade: g,
              attempts: att,
              date: s.date,
              gym: rawGym || '未命名岩馆',
              sessionId: s.id,
            };
          }
        }
      }
    }

    if (
      s.climbs.length > 0
      && (!bestSession || sScore > bestSession.score || (sScore === bestSession.score && s.date > bestSession.date))
    ) {
      bestSession = {
        id: s.id,
        date: s.date,
        gym: rawGym || '未命名岩馆',
        climbs: s.climbs.length,
        sends: sSends,
        score: Math.round(sScore),
      };
    }
  }

  for (let i = 0; i < 12; i++) {
    const arr = monthScores[i];
    if (arr.length > 0) {
      monthly[i].avgScore = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
    }
  }

  const activeMonths = monthly.filter((m) => m.sessions > 0).length;
  const bestMonth = monthly
    .filter((m) => m.climbs > 0)
    .sort((a, b) => b.climbs - a.climbs || b.sends - a.sends || b.month - a.month)[0] ?? null;

  let topGym: YearTopGym | null = null;
  for (const entry of gymGroups.values()) {
    const displayName = [...entry.names.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    if (
      !topGym
      || entry.sessions > topGym.sessions
      || (entry.sessions === topGym.sessions && entry.climbs > topGym.climbs)
    ) {
      topGym = {
        name: displayName,
        sessions: entry.sessions,
        climbs: entry.climbs,
        share: yearSessions.length > 0 ? entry.sessions / yearSessions.length : 0,
      };
    }
  }

  const sendRate = climbs > 0 ? sends / climbs : 0;
  const flashRate = climbs > 0 ? flashes / climbs : 0;
  const bestStreakWeeks = longestWeekStreak(climbDates);
  const persona = pickPersona({
    sessions: yearSessions.length,
    sends,
    flashRate,
    hardestSend,
    bestStreakWeeks,
    uniqueGyms: gymGroups.size,
  });

  return {
    year,
    sessions: yearSessions.length,
    climbs,
    sends,
    flashes,
    attempts,
    sendRate,
    flashRate,
    hardestSend,
    hardestFlash,
    activeMonths,
    monthly,
    breakthroughs,
    topGym,
    uniqueGyms: gymGroups.size,
    bestStreakWeeks,
    grindiest,
    bestMonth,
    bestSession,
    isCompact: yearSessions.length < 5,
    personaTitle: persona.title,
    personaSubtitle: persona.subtitle,
  };
}
