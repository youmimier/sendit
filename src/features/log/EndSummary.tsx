import type { Session } from '@/types';
import type { BadgeState } from '@/lib/achievements';
import { sessionDuration, sessionQuip, type SessionStats } from './logic';
import { GradeBadge, Sheet, StatGrid } from './ui';
import { formatDuration } from '@/lib/date';
import s from './EndSummary.module.css';

export interface EndSummaryProps {
  open: boolean;
  session: Session;
  stats: SessionStats;
  badges: BadgeState[];
  now: number;
  onClose: () => void;
  onViewDetail: () => void;
  onHome: () => void;
}

/** 结束 Session 的小结弹层。真正 endSession 由调用方在两个出口里执行。 */
export default function EndSummary({ open, session, stats, badges, now, onClose, onViewDetail, onHome }: EndSummaryProps) {
  return (
    <Sheet
      open={open}
      title="收工小结"
      subtitle={`${session.date}${session.gym ? ` · ${session.gym}` : ''} · ${formatDuration(sessionDuration(session, now))}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={s.secondary} onClick={onClose}>
            继续爬
          </button>
          <button type="button" className={s.primary} onClick={onViewDetail}>
            去看战绩
          </button>
        </>
      }
    >
      <div className={s.hero}>
        <span className={s.kicker}>THAT'S A WRAP</span>
        <h3 className={s.heroTitle}>
          <span className={s.heroBig}>{stats.climbs}</span>
          <span className={s.heroUnit}>条线路</span>
          <span className={s.heroDot}>/</span>
          <span className={s.heroBig}>{stats.sends}</span>
          <span className={s.heroUnit}>完攀</span>
          {stats.flashes > 0 ? <span className={s.heroFlash}>{stats.flashes} FLASH</span> : null}
        </h3>
      </div>

      <StatGrid
        items={[
          { label: '条数', value: stats.climbs, accent: 'paper' },
          { label: '完攀', value: stats.sends, accent: 'neon' },
          { label: 'FLASH', value: stats.flashes, accent: 'orange' },
          {
            label: '最高完攀',
            value: stats.hardestSend === null ? '—' : <GradeBadge grade={stats.hardestSend} size="sm" />,
            accent: 'paper',
          },
        ]}
      />

      <p className={s.detail}>
        尝试 {stats.attempts} 次 · 完攀率 {Math.round(stats.sendRate * 100)}% · 未完成 {stats.projects} 条
      </p>

      <p className={s.quip}>「{sessionQuip(stats)}」</p>

      <div className={s.badgeBlock}>
        <span className={s.badgeLabel}>本次徽章</span>
        {badges.length > 0 ? (
          <ul className={s.badgeList}>
            {badges.map((b) => (
              <li key={b.def.id} className={s.badge}>
                <b>{b.def.name}</b>
                <i>{b.def.en}</i>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.badgeEmpty}>本次没有新解锁——线还在,明天继续。</p>
        )}
      </div>

      <button type="button" className={s.homeLink} onClick={onHome}>
        结束并回首页 →
      </button>
    </Sheet>
  );
}
