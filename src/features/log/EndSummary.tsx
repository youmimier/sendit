import type { Session } from '@/types';
import type { BadgeState } from '@/lib/achievements';
import { formatDuration } from '@/lib/date';
import Button from '@/ui/Button';
import GradeBadge from '@/ui/GradeBadge';
import NumberStat from '@/ui/NumberStat';
import Sheet from '@/ui/Sheet';
import { sessionDuration, sessionQuip, type SessionStats } from './logic';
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
      surface="paper"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className={s.footBtn}>
            继续爬
          </Button>
          <Button variant="primary" onClick={onViewDetail} className={s.footBtn}>
            去看战绩
          </Button>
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

      <div className={s.stats}>
        <NumberStat value={stats.climbs} label="条数" tone="black" size="md" />
        <NumberStat value={stats.sends} label="完攀" tone="black" size="md" />
        <NumberStat value={stats.flashes} label="FLASH" tone="orange" size="md" />
        <div className={s.hardest}>
          {stats.hardestSend === null ? <span className={s.dash}>—</span> : <GradeBadge grade={stats.hardestSend} size="sm" />}
          <span className={s.hardestLabel}>最高完攀</span>
        </div>
      </div>

      <p className={s.detail}>
        尝试 {stats.attempts} 次 · 完攀率 {Math.round(stats.sendRate * 100)}% · 未完成 {stats.projects} 条
      </p>

      <p className={s.quipWrap}>
        <span className={s.quip}>「{sessionQuip(stats)}」</span>
      </p>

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

      <Button variant="ghost" full onClick={onHome} className={s.homeBtn}>
        结束并回首页 →
      </Button>
    </Sheet>
  );
}
