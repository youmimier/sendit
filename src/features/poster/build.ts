import type { MonthStats } from '@/lib/stats';
import type { Session } from '@/types';
import { BANANA_RANK_TIERS, computeBananaRank, type BananaRankResult } from '@/lib/bananaRank';
import { gradeLabel } from '@/lib/grades';
import { monthEn, splitYM } from '@/lib/date';
import { monthTitle, sessionTitle, type MonthTitle } from '@/features/report/title';
import type { PosterData, PosterRankInfo } from './types';

const p2 = (n: number) => String(n).padStart(2, '0');

function toRankInfo(rank: BananaRankResult): PosterRankInfo {
  return {
    level: rank.tier.level,
    title: rank.tier.title,
    enTitle: rank.tier.enTitle,
    mascot: rank.tier.mascot,
    accent: rank.tier.accent,
    softBg: rank.tier.softBg,
  };
}

function fallbackRankFromMonth(st: MonthStats): PosterRankInfo {
  const hardest = st.hardestSend ?? -1;
  let tier = BANANA_RANK_TIERS[0];
  for (let i = BANANA_RANK_TIERS.length - 1; i >= 0; i--) {
    const t = BANANA_RANK_TIERS[i];
    if (hardest >= t.minGrade && st.sends >= t.minSends && st.sessions >= t.minSessions) {
      tier = t;
      break;
    }
  }
  return {
    level: tier.level,
    title: tier.title,
    enTitle: tier.enTitle,
    mascot: tier.mascot,
    accent: tier.accent,
    softBg: tier.softBg,
  };
}

export function formatMonthDelta(delta: MonthStats['delta']): { text: string; positive: boolean | null } {
  if (!delta) {
    return { text: '首月建档 · 成长起点', positive: null };
  }
  const cSign = delta.climbs >= 0 ? '+' : '';
  const rPct = Math.round(delta.sendRate * 100);
  const rSign = rPct >= 0 ? '+' : '';
  return {
    text: `环比 ${cSign}${delta.climbs} 条 · 完攀率 ${rSign}${rPct}%`,
    positive: delta.climbs >= 0 && rPct >= 0 ? true : delta.climbs < 0 && rPct < 0 ? false : delta.climbs >= 0,
  };
}

export function posterDataFromMonth(
  st: MonthStats,
  title: MonthTitle = monthTitle(st),
  rank?: BananaRankResult,
): PosterData {
  const { year, month } = splitYM(st.ym);
  const hardest = st.hardestSend;
  const mom = formatMonthDelta(st.delta);
  return {
    kind: 'month',
    stamp: `${year} / ${p2(month)}`,
    headline: `${monthEn(st.ym)} REPORT`,
    subline: `MiGo 香蕉派 · ${month} 月度报告`,
    sessions: st.sessions,
    climbs: st.climbs,
    flashes: st.flashes,
    sendRate: st.sendRate,
    hardestSend: hardest,
    gradeDist: st.gradeDist.map((g) => ({ grade: g.grade, total: g.total })),
    title: { name: title.name, en: title.en },
    bananaRank: rank ? toRankInfo(rank) : fallbackRankFromMonth(st),
    momText: mom.text,
    momPositive: mom.positive,
    highlights: [
      { label: '进馆次数', value: `${st.sessions} 次` },
      { label: '尝试次数', value: `${st.attempts} 次` },
      {
        label: '最佳单日',
        value: st.bestDay ? `${st.bestDay.climbs} 条` : '—',
      },
    ],
    slug: `banana-climb-${st.ym}`,
  };
}

export function posterDataFromSession(session: Session, rank?: BananaRankResult): PosterData {
  const climbs = session.climbs;
  const done = climbs.filter((c) => c.result !== 'project');
  const flashes = climbs.filter((c) => c.result === 'flash').length;
  const hardest = done.reduce<number | null>((m, c) => (m === null || c.grade > m ? c.grade : m), null);
  const dist = new Map<number, number>();
  climbs.forEach((c) => dist.set(c.grade, (dist.get(c.grade) ?? 0) + 1));
  const gradeDist = [...dist.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([grade, total]) => ({ grade, total }));
  const [, m, d] = session.date.split('-');
  const title = sessionTitle(session);
  const maxAttempts = climbs.reduce((x, c) => Math.max(x, c.attempts), 0);
  const resolvedRank = rank ?? computeBananaRank([session]);

  return {
    kind: 'session',
    stamp: `${p2(Number(m))} / ${p2(Number(d))}`,
    headline: 'SESSION RECORD',
    subline: session.gym ? `${session.gym} · MiGo 香蕉派战报` : 'MiGo 香蕉派 · 单次战报',
    sessions: 1,
    climbs: climbs.length,
    flashes,
    sendRate: climbs.length ? done.length / climbs.length : 0,
    hardestSend: hardest,
    gradeDist,
    title: { name: title.name, en: title.en },
    bananaRank: toRankInfo(resolvedRank),
    momText: `单场完攀 ${done.length} 条 · 一把过 ${flashes} 条`,
    momPositive: done.length > 0 ? true : null,
    highlights: [
      { label: '完攀条数', value: `${done.length} 条` },
      { label: '最多尝试', value: maxAttempts ? `${maxAttempts} 次` : '—' },
      { label: '最高难度', value: hardest !== null ? gradeLabel(hardest) : '—' },
    ],
    slug: `banana-climb-session-${session.date}`,
  };
}
