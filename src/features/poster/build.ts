import type { MonthStats } from '@/lib/stats';
import type { Session } from '@/types';
import { gradeLabel } from '@/lib/grades';
import { monthEn, splitYM } from '@/lib/date';
import { monthTitle, sessionTitle, type MonthTitle } from '@/features/report/title';
import type { PosterData } from './types';

const p2 = (n: number) => String(n).padStart(2, '0');

export function posterDataFromMonth(st: MonthStats, title: MonthTitle = monthTitle(st)): PosterData {
  const { year, month } = splitYM(st.ym);
  const hardest = st.hardestSend;
  return {
    kind: 'month',
    stamp: `${year} / ${p2(month)}`,
    headline: `${monthEn(st.ym)} WRAPPED`,
    subline: `你的 ${month} 月战绩`,
    sessions: st.sessions,
    climbs: st.climbs,
    sendRate: st.sendRate,
    hardestSend: hardest,
    gradeDist: st.gradeDist.map((g) => ({ grade: g.grade, total: g.total })),
    title: { name: title.name, en: title.en },
    highlights: [
      { label: 'FLASH', value: `${st.flashes}` },
      { label: '尝试次数', value: `${st.attempts}` },
      {
        label: '最佳单日',
        value: st.bestDay ? `${st.bestDay.climbs} 条` : '—',
      },
    ],
    slug: `sendit-${st.ym}`,
  };
}

export function posterDataFromSession(session: Session): PosterData {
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

  return {
    kind: 'session',
    stamp: `${p2(Number(m))} / ${p2(Number(d))}`,
    headline: 'SESSION RECORD',
    subline: session.gym ? `${session.gym} · 单次战绩` : '单次战绩',
    sessions: 1,
    climbs: climbs.length,
    sendRate: climbs.length ? done.length / climbs.length : 0,
    hardestSend: hardest,
    gradeDist,
    title: { name: title.name, en: title.en },
    highlights: [
      { label: 'FLASH', value: `${flashes}` },
      { label: '最多尝试', value: maxAttempts ? `${maxAttempts} 次` : '—' },
      { label: '最高难度', value: hardest !== null ? gradeLabel(hardest) : '—' },
    ],
    slug: `sendit-session-${session.date}`,
  };
}
