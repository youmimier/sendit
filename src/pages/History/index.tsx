import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { monthCn, monthEn, splitYM } from '@/lib/date';
import EmptyState from '@/ui/EmptyState';
import PageHeader from '@/ui/PageHeader';
import SegmentedControl from '@/ui/SegmentedControl';
import { haptic } from '@/ui/haptic';
import { useDemoPreview } from '@/features/log';
import SessionTicket from './SessionTicket';
import { HISTORY_FILTERS, filterSessions, groupByMonth, type HistoryFilter } from './filters';
import s from './HistoryPage.module.css';

export default function HistoryPage() {
  useDemoPreview();
  const navigate = useNavigate();
  const sessions = useStore((st) => st.sessions);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const climbTotal = useMemo(() => sessions.reduce((n, x) => n + x.climbs.length, 0), [sessions]);
  const filtered = useMemo(() => filterSessions(sessions, filter), [sessions, filter]);
  const groups = useMemo(() => groupByMonth(filtered), [filtered]);

  return (
    <div className={s.page}>
      <PageHeader
        kicker="HISTORY / 历史"
        title="历史"
        subtitle={sessions.length > 0 ? `${sessions.length} 次攀岩 · ${climbTotal} 条线路` : '你的每次出勤都在这里'}
      />

      <SegmentedControl
        label="记录与日历"
        active="/history"
        items={[
          { to: '/history', label: '记录' },
          { to: '/calendar', label: '日历' },
        ]}
        className={s.seg}
      />

      {sessions.length > 0 && (
        <div className={s.filters} role="group" aria-label="筛选攀岩记录">
          {HISTORY_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`${s.filter} ${filter === f.key ? s.filterOn : ''}`}
              aria-pressed={filter === f.key}
              onClick={() => {
                haptic('light');
                setFilter(f.key);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 ? (
        <div className={s.emptyWrap}>
          {sessions.length === 0 ? (
            <EmptyState
              title="战绩本还是空的"
              description="进馆爬一条，这里就有东西了。"
              actionLabel="去记一条"
              onAction={() => navigate('/log')}
            />
          ) : (
            <EmptyState
              title="这个筛选下没有记录"
              description="换个筛选条件，或者看看全部记录。"
              actionLabel="看全部记录"
              onAction={() => setFilter('all')}
            />
          )}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.ym} className={s.group} aria-label={`${g.ym} 的记录`}>
            <h2 className={s.monthTitle}>
              <span className={s.monthEn}>{monthEn(g.ym)}</span>
              <span className={s.monthCn}>
                {splitYM(g.ym).year} · {monthCn(g.ym)} · {g.sessions.length} 次
              </span>
            </h2>
            {g.sessions.map((session) => (
              <SessionTicket key={session.id} session={session} />
            ))}
          </section>
        ))
      )}
    </div>
  );
}
