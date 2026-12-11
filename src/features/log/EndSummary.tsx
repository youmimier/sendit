import { useMemo } from 'react';
import type { Session } from '@/types';
import type { BadgeState } from '@/lib/achievements';
import { computeBananaRank } from '@/lib/bananaRank';
import { formatDuration } from '@/lib/date';
import { gradeLabel } from '@/lib/grades';
import { computeNextGoal } from '@/lib/nextGoal';
import { deriveProjects, projectsSentInSession } from '@/lib/projects';
import { useStore } from '@/store';
import { BigBananaSpark, ClimberBanana } from '@/ui';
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

/** 香蕉攀岩收工战报卡：ClimberBanana 主角 + 实时香蕉成长等级胶囊 + 核心统计与 3 出口按钮。 */
export default function EndSummary({ open, session, stats, badges, now, onClose, onViewDetail, onHome }: EndSummaryProps) {
  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const mergedSessions = useMemo(
    () => (sessions.some((x) => x.id === session.id) ? sessions : [...sessions, session]),
    [sessions, session],
  );
  const rank = useMemo(() => computeBananaRank(mergedSessions), [mergedSessions]);

  const sentProjects = useMemo(
    () => (open ? projectsSentInSession(mergedSessions, session.id) : []),
    [open, mergedSessions, session.id],
  );

  const goalReview = useMemo(() => {
    if (!open) return null;
    const prior = mergedSessions.filter((x) => x.id !== session.id);
    if (prior.length === 0) return null;
    const { active } = deriveProjects(prior, routeSets, routes);
    const goal = computeNextGoal(prior, active, session.gym);
    if (!goal) return null;

    const focusGrade = goal.focusGrade;
    const gradeSends =
      focusGrade === null
        ? 0
        : session.climbs.filter(
            (c) => (c.result === 'send' || c.result === 'flash') && c.grade >= focusGrade,
          ).length;
    const projectTouched = goal.focusProject
      ? session.climbs.some(
          (c) => c.projectKey === goal.focusProject!.key || c.id === goal.focusProject!.key,
        )
      : false;
    const projectSent = goal.focusProject
      ? sentProjects.some((p) => p.key === goal.focusProject!.key)
      : false;

    const hit = gradeSends > 0 || projectSent || projectTouched;
    let statusText: string;
    if (projectSent) {
      statusText = `已送掉目标项目线「${goal.focusProject!.title}」`;
    } else if (focusGrade !== null && gradeSends > 0) {
      statusText = `本场拿下 ${gradeSends} 条 ${gradeLabel(focusGrade)}+ 完攀`;
    } else if (projectTouched && goal.focusProject) {
      statusText = `本场继续推进了项目线「${goal.focusProject.title}」`;
    } else {
      statusText = '今天先攒手感，下次继续冲这个目标';
    }
    return { headline: goal.headline, hit, statusText };
  }, [open, mergedSessions, routeSets, routes, session, sentProjects]);

  return (
    <Sheet
      open={open}
      title="岩记 · 收工战报"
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
      {/* 顶部香蕉攀岩收工战报英雄卡 */}
      <div className={s.heroCard}>
        <div className={s.heroTopRow}>
          <span className={s.kicker}>
            <BigBananaSpark size={11} className={s.kickerSpark} />
            SEND IT. · 完攀收工
          </span>
          <span
            className={s.rankPill}
            style={{ background: rank.tier.softBg, borderColor: rank.tier.accent }}
          >
            <span className={s.rankDot} style={{ background: rank.tier.accent }} aria-hidden="true" />
            <span className={s.rankText}>
              {rank.tier.title} · Lv.{rank.tier.level}
            </span>
          </span>
        </div>

        <div className={s.heroHead}>
          <span className={s.heroMascotWrap} aria-hidden="true">
            <ClimberBanana size={76} className={s.heroMascot} />
          </span>
          <div className={s.heroMeta}>
            <h3 className={s.heroTitle}>
              <span className={s.heroBig}>{stats.climbs}</span>
              <span className={s.heroUnit}>条线路</span>
              <span className={s.heroDot}>/</span>
              <span className={s.heroBig}>{stats.sends}</span>
              <span className={s.heroUnit}>完攀</span>
              {stats.flashes > 0 ? <span className={s.heroFlash}>{stats.flashes} FLASH</span> : null}
            </h3>
            <p className={s.rankTagline}>{rank.tier.tagline}</p>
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

      {/* 送掉的项目线专属高光庆祝卡 */}
      {sentProjects.length > 0 ? (
        <div className={s.projectCelebrate} aria-label="本次送掉的项目线">
          <div className={s.projectHead}>
            <span className={s.projectTitle}>★ 项目线终于送掉了！</span>
            <span className={s.projectCount}>+{sentProjects.length}</span>
          </div>
          <ul className={s.projectList}>
            {sentProjects.map((p) => (
              <li key={p.key} className={s.projectItem}>
                <GradeBadge grade={p.grade} size="sm" />
                <div className={s.projectMeta}>
                  <strong>{p.title}</strong>
                  <span>
                    磨了 {p.sessionCount} 场 · 共 {p.totalAttempts} 把
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* 本次目标达成度回看 */}
      {goalReview ? (
        <div className={cx(s.goalBox, goalReview.hit && s.goalHit)}>
          <div className={s.goalRow}>
            <span className={s.goalLabel}>今日目标回看</span>
            <span className={cx(s.goalBadge, goalReview.hit && s.goalBadgeHit)}>
              {goalReview.hit ? '已推进 ✓' : '下次继续'}
            </span>
          </div>
          <p className={s.goalHeadline}>{goalReview.headline}</p>
          <p className={s.goalStatus}>{goalReview.statusText}</p>
        </div>
      ) : null}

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
          <p className={s.badgeEmpty}>这场没撞上新徽章，但手感已经攒进肌肉记忆里了。</p>
        )}
      </div>

      <Button variant="ghost" size="sm" full onClick={onHome} className={s.homeBtn}>
        结束并回首页
      </Button>
    </Sheet>
  );
}
