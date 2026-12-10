import type { Session } from '@/types';
import type { BadgeState } from '@/lib/achievements';
import { formatDuration } from '@/lib/date';
import { BigBananaMark, BigBananaSpark } from '@/ui';
import Button from '@/ui/Button';
import GradeBadge from '@/ui/GradeBadge';
import Sheet from '@/ui/Sheet';
import BadgeIcon from '@/features/badges/BadgeIcon';
import { sessionDuration, sessionQuip, type SessionStats } from './logic';
import s from './EndSummary.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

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

/** Apple Fitness 运动完成风格收工小结。真正 endSession 由调用方在两个出口里执行。 */
export default function EndSummary({ open, session, stats, badges, now, onClose, onViewDetail, onHome }: EndSummaryProps) {
  return (
    <Sheet
      open={open}
      title="收工小结"
      subtitle={`${session.date}${session.gym ? ` · ${session.gym}` : ''} · ${formatDuration(sessionDuration(session, now))}`}
      surface="paper"
      className={s.sheet}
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
      {/* 顶部大香蕉雕塑庆祝卡 */}
      <div className={s.heroCard}>
        <div className={s.heroWatermark} aria-hidden="true">
          <BigBananaMark size={116} subtle />
        </div>

        <div className={s.heroHead}>
          <span className={s.heroEmblem} aria-hidden="true">
            <BigBananaMark size={30} className={s.heroMark} />
          </span>
          <div className={s.heroMeta}>
            <span className={s.kicker}>
              <BigBananaSpark size={11} className={s.kickerSpark} />
              SESSION COMPLETE · 完攀收工
            </span>
            <h3 className={s.heroTitle}>
              <span className={s.heroBig}>{stats.climbs}</span>
              <span className={s.heroUnit}>条线路</span>
              <span className={s.heroDot}>/</span>
              <span className={s.heroBig}>{stats.sends}</span>
              <span className={s.heroUnit}>完攀</span>
              {stats.flashes > 0 ? <span className={s.heroFlash}>{stats.flashes} FLASH</span> : null}
            </h3>
          </div>
        </div>

        {/* 阳光香蕉金核心成绩网格 */}
        <div className={s.stats}>
          <div className={s.statTile}>
            <strong className={s.statVal}>{stats.climbs}</strong>
            <span className={s.statLabel}>条数</span>
          </div>
          <div className={s.statTile}>
            <strong className={cx(s.statVal, s.statSend)}>{stats.sends}</strong>
            <span className={s.statLabel}>完攀</span>
          </div>
          <div className={s.statTile}>
            <strong className={cx(s.statVal, s.statFlash)}>{stats.flashes}</strong>
            <span className={s.statLabel}>FLASH</span>
          </div>
          <div className={s.statTile}>
            {stats.hardestSend === null ? (
              <span className={s.dash}>—</span>
            ) : (
              <GradeBadge grade={stats.hardestSend} size="sm" />
            )}
            <span className={s.statLabel}>最高完攀</span>
          </div>
        </div>

        <p className={s.detail}>
          尝试 {stats.attempts} 次 · 完攀率 {Math.round(stats.sendRate * 100)}% · 未完成 {stats.projects} 条
        </p>
      </div>

      {/* 鼓励金句 */}
      <p className={s.quipWrap}>
        <span className={s.quip}>「{sessionQuip(stats)}」</span>
      </p>

      {/* 新解锁徽章横排光晕展台 */}
      <div className={s.badgeBlock}>
        <div className={s.badgeHead}>
          <span className={s.badgeLabel}>本次徽章</span>
          {badges.length > 0 ? <span className={s.badgeCount}>+{badges.length}</span> : null}
        </div>
        {badges.length > 0 ? (
          <ul className={s.badgeList}>
            {badges.map((b) => (
              <li key={b.def.id} className={s.badge}>
                <span className={cx(s.badgeIco, s[`tier_${b.def.tier}`])} aria-hidden="true">
                  <BadgeIcon icon={b.def.icon} size={20} />
                </span>
                <b>{b.def.name}</b>
                <i>{b.def.en}</i>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.badgeEmpty}>本次没有新解锁——线还在，明天继续。</p>
        )}
      </div>

      <Button variant="ghost" full onClick={onHome} className={s.homeBtn}>
        结束并回首页 →
      </Button>
    </Sheet>
  );
}
