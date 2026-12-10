import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@/types';
import { weekdayCn } from '@/lib/date';
import { gradeLabel } from '@/lib/grades';
import { ChevronRightIcon, sessionStats } from '@/features/log';
import s from './SessionTicket.module.css';

export interface SessionTicketProps {
  session: Session;
}

/** 历史时间轴纯净白卡：清晰日期徽章 + 岩馆 + 统计 + 最高 V 级大香蕉金胶囊。 */
function SessionTicket({ session }: SessionTicketProps) {
  const stats = sessionStats(session);
  const [, , d] = session.date.split('-');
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
        {stats.hardestSend === null ? (
          <span className={s.dash}>—</span>
        ) : (
          <span className={s.gradePill}>{gradeLabel(stats.hardestSend)}</span>
        )}
        <ChevronRightIcon size={16} className={s.chev} />
      </span>
    </Link>
  );
}

export default memo(SessionTicket);
