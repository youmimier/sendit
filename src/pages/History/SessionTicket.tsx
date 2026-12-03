import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@/types';
import { gradeColor } from '@/lib/grades';
import { parseDate, weekdayCn } from '@/lib/date';
import GradeBadge from '@/ui/GradeBadge';
import { sessionStats } from '@/features/log';
import s from './SessionTicket.module.css';

export interface SessionTicketProps {
  session: Session;
}

/** 历史列表的「票根」卡片;做 memo,便于 100+ 场次的长列表滚动。 */
function SessionTicket({ session }: SessionTicketProps) {
  const stats = sessionStats(session);
  const d = parseDate(session.date);
  const active = !session.endedAt;
  const label = `${session.date} ${session.gym ?? ''} ${stats.climbs} 条线路,查看详情`;

  return (
    <Link className={s.card} to={`/session/${session.id}`} aria-label={label}>
      <div className={s.dateBlock}>
        <span className={s.day}>{String(d.getDate()).padStart(2, '0')}</span>
        <span className={s.week}>{weekdayCn(session.date)}</span>
        {active ? <span className={s.live}>LIVE</span> : null}
      </div>

      <div className={s.body}>
        <div className={s.topRow}>
          <span className={s.gym}>{session.gym || '未命名岩馆'}</span>
          <span className={s.count}>{stats.climbs} 条</span>
        </div>

        <div className={s.metrics}>
          <span className={s.metric}>
            <b className={s.neon}>{stats.sends}</b> 完攀
          </span>
          <span className={s.metric}>
            <b className={s.orange}>{stats.flashes}</b> FLASH
          </span>
          <span className={s.metric}>
            最高{' '}
            {stats.hardestSend === null ? <b className={s.dim}>—</b> : <GradeBadge grade={stats.hardestSend} size="sm" />}
          </span>
        </div>

        {stats.gradeCounts.length > 0 ? (
          <div className={s.gradeBar} aria-hidden="true">
            {stats.gradeCounts.map(({ grade, total }) => (
              <span
                key={grade}
                className={s.gradeSeg}
                style={{ flexGrow: total, background: gradeColor(grade) }}
              />
            ))}
          </div>
        ) : (
          <div className={s.emptyBar} aria-hidden="true" />
        )}
      </div>
    </Link>
  );
}

export default memo(SessionTicket);
