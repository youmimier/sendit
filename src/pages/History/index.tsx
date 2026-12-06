import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { monthCn, monthEn, splitYM } from '@/lib/date';
import Button from '@/ui/Button';
import TabBar from '@/ui/TabBar';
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
      <header className={s.head}>
        <span className={s.kicker}>THE ARCHIVE</span>
        <h1 className={s.title}>历史</h1>
        <p className={s.sub}>
          {sessions.length} 次攀岩 · {climbTotal} 条线路
        </p>
        <TabBar label="记录与日历" active="/history" items={[{ to: '/history', label: '记录' }, { to: '/calendar', label: '日历' }]} />
      </header>

      <div className={s.filters} role="group" aria-label="筛选攀岩记录">
        {HISTORY_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`${s.filter} ${filter === f.key ? s.filterOn : ''}`}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className={s.empty}>
          {sessions.length === 0 ? (
            <>
              <p className={s.emptyTitle}>战绩本还是空的。</p>
              <p className={s.emptySub}>进馆,爬一条,这里就有东西了。</p>
              <div className={s.emptyAction}>
                <Button variant="neon" size="lg" onClick={() => navigate('/log')}>
                  去记一条
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className={s.emptyTitle}>这个筛选下没有记录。</p>
              <p className={s.emptySub}>换个筛选,或者把这次的 FLASH 补上?</p>
              <div className={s.emptyAction}>
                <Button variant="ghost" size="lg" onClick={() => setFilter('all')}>
                  看全部记录
                </Button>
              </div>
            </>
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
