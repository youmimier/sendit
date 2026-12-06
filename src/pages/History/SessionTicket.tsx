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

/** 历史列表的一条记录:两行,日期 · 岩馆 / 条数 · 完攀 · FLASH + 最高难度。 */
function SessionTicket({ session }: SessionTicketProps) {
  const stats = sessionStats(session);
  const [, m, d] = session.date.split('-');
  const active = !session.endedAt;
  const label = `${session.date} ${session.gym ?? ''} ${stats.climbs} 条线路,查看详情`;

  return (
    <Link className={s.card} to={`/session/${session.id}`} aria-label={label}>
      <span className={s.body}>
        <span className={s.topRow}>
          <span className={s.date}>{m}.{d} {weekdayCn(session.date)}</span>
          <span className={s.sep} aria-hidden="true">·</span>
          <span className={s.gym}>{session.gym || '未命名岩馆'}</span>
          {active ? <span className={s.live}>进行中</span> : null}
        </span>
        <span className={s.metrics}>
          <span className={s.metric}><b>{stats.climbs}</b> 条</span>
          <span className={s.dot} aria-hidden="true">·</span>
          <span className={s.metric}><b>{stats.sends}</b> 完攀</span>
          <span className={s.dot} aria-hidden="true">·</span>
          <span className={s.metric}><b>{stats.flashes}</b> FLASH</span>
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
