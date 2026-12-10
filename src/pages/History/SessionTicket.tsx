import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Session, VideoClip } from '@/types';
import { weekdayCn } from '@/lib/date';
import { gradeLabel } from '@/lib/grades';
import { ChevronRightIcon, PlayIcon, sessionStats } from '@/features/log';
import s from './SessionTicket.module.css';

export interface SessionTicketProps {
  session: Session;
  /** 本场关联的视频列表（由父层按 sessionId 预先索引，空时不传或为空） */
  clips?: VideoClip[];
  /** 是否为该月份分组中的最后一场，用于柔和收尾时间轴竖线 */
  isLastInGroup?: boolean;
}

const MAX_THUMBS = 4;

/** 攀岩日记时间轴卡：左侧香蕉金时间轴 + 右侧立体圆角日记卡 + 底部迷你视频缩略图条。 */
function SessionTicket({ session, clips, isLastInGroup }: SessionTicketProps) {
  const stats = sessionStats(session);
  const [, , d] = session.date.split('-');
  const active = !session.endedAt;
  const videoCount = clips?.length ?? 0;
  const visibleClips = videoCount > 0 ? clips!.slice(0, MAX_THUMBS) : null;
  const extraCount = videoCount > MAX_THUMBS ? videoCount - MAX_THUMBS : 0;

  return (
    <Link className={s.item} to={`/session/${session.id}`}>
      {/* 左侧时间轴竖线 + 香蕉金时间圆点 */}
      <span className={s.rail} aria-hidden="true">
        <span className={`${s.railLine} ${isLastInGroup ? s.railLineEnd : ''}`} />
        <span className={`${s.railDot} ${active ? s.railDotLive : ''}`} />
      </span>

      {/* 右侧立体圆角日记卡 */}
      <span className={s.card}>
        <span className={s.cardMain}>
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
              {videoCount > 0 ? ` · ${videoCount} 视频` : ''}
            </span>
            {session.note ? <span className={s.note}>{session.note}</span> : null}
          </span>

          <span className={s.badgeSlot}>
            {stats.hardestSend === null ? (
              <span className={s.dash}>—</span>
            ) : (
              <span className={s.gradePill}>{gradeLabel(stats.hardestSend)}</span>
            )}
            <ChevronRightIcon size={16} className={s.chev} />
          </span>
        </span>

        {visibleClips ? (
          <span className={s.videoStrip} aria-label={`本场 ${videoCount} 段视频预览`}>
            {visibleClips.map((clip) => {
              const climb = clip.climbId ? session.climbs.find((c) => c.id === clip.climbId) : undefined;
              const tag = climb ? gradeLabel(climb.grade) : '整场';
              return (
                <span key={clip.id} className={s.thumb}>
                  {clip.thumbDataUrl ? (
                    <img
                      src={clip.thumbDataUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={s.thumbImg}
                    />
                  ) : (
                    <span className={s.thumbFallback} aria-hidden="true" />
                  )}
                  <span className={s.playBadge} aria-hidden="true">
                    <PlayIcon size={10} />
                  </span>
                  <span className={s.thumbGrade}>{tag}</span>
                </span>
              );
            })}
            {extraCount > 0 ? (
              <span className={s.thumbMore} aria-hidden="true">+{extraCount}</span>
            ) : null}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export default memo(SessionTicket);
