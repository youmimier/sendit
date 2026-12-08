import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@/types';
import { weekdayCn } from '@/lib/date';
import GradeBadge from '@/ui/GradeBadge';
import { sessionStats } from '@/features/log';
import s from './SessionTicket.module.css';

export interface SessionTicketProps {
  session: Session;
}

/** 历史时间轴的一条记录:日期做主锚点,岩馆次之,数字收在第二行。 */
function SessionTicket({ session }: SessionTicketProps) {
  const stats = sessionStats(session);
  const [, m, d] = session.date.split('-');
  const active = !session.endedAt;

  return (
    <Link className={s.card} to={`/session/${session.id}`}>
      <span className={s.dateCol}>
        <span className={s.day}>{Number(d)}</span>
        <span className={s.week}>{weekdayCn(session.date)}</span>
      </span>

      <span className={s.body}>
        <span className={s.topRow}>
          <span className={s.gym}>{session.gym || '未命名岩馆'}</span>
          {active ? <span className={s.live}>进行中</span> : null}
        </span>
        <span className={s.meta}>
          {stats.climbs} 条 · {stats.sends} 完攀
          {stats.flashes > 0 ? ` · ${stats.flashes} FLASH` : ''}
        </span>
      </span>

      <span className={s.badgeSlot}>
        {stats.hardestSend === null
          ? <span className={s.dash}>—</span>
          : <GradeBadge grade={stats.hardestSend} size="sm" flat />}
      </span>
    </Link>
  );
}

export default memo(SessionTicket);
