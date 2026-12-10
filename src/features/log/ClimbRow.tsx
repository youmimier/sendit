import { useRef, useState, type CSSProperties } from 'react';
import type { Climb, ClimbFeel } from '@/types';
import GradeBadge from '@/ui/GradeBadge';
import { haptic } from '@/ui/haptic';
import { ChevronRightIcon, formatClock, holdColorCls, holdColorStyle, ResultSticker } from './ui';
import s from './ClimbRow.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');
const OPEN_X = -88;

const SUBLINE: Record<Climb['result'], string> = {
  send: '磨上去了',
  flash: '一把过',
  project: '还在磨',
};

const FEEL_LABEL: Record<ClimbFeel, string> = {
  soft: '偏软',
  fair: '相当',
  hard: '偏硬',
};

const GRADE_PILL_STYLE: Record<Climb['result'], CSSProperties> = {
  send: { background: 'var(--send-soft)', color: '#0d7c43' },
  flash: { background: 'var(--flash-soft)', color: '#c44108' },
  project: { background: 'var(--project-soft)', color: '#4b5563' },
};

export interface ClimbRowProps {
  climb: Climb;
  onOpen: (climb: Climb) => void;
  onDelete?: (climb: Climb) => void;
  /** 新记入的线路，触发 banana-pop 弹簧入场动效 */
  isNew?: boolean;
  /** 这条线路关联的视频数量;>0 时在行尾显示缩略图入口 */
  videoCount?: number;
  videoThumb?: string | null;
  onPlayVideo?: () => void;
  /** V6 项目线：手动标星「☆ 在磨」（仅在 project 或已标星线路展示） */
  onToggleStar?: (climb: Climb) => void;
}

/** 线路行：必须保持 div[role=button] 且不加 aria-label；点开编辑，左滑露出删除。 */
export default function ClimbRow({
  climb,
  onOpen,
  onDelete,
  isNew,
  videoCount = 0,
  videoThumb,
  onPlayVideo,
  onToggleStar,
}: ClimbRowProps) {
  const showStar = Boolean(onToggleStar && (climb.result === 'project' || climb.starred));
  const hasVideo = videoCount > 0 && Boolean(onPlayVideo);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; base: number; active: boolean; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, base: dx, active: false, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(my) > 10 && Math.abs(my) >= Math.abs(mx)) {
        drag.current = null;
        return;
      }
      if (Math.abs(mx) < 10 || Math.abs(mx) <= Math.abs(my)) return;
      d.active = true;
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        /* 合成事件降级 */
      }
    }
    d.moved = true;
    setDx(Math.max(OPEN_X, Math.min(0, d.base + mx)));
  };

  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.active) return;
    setDx((v) => (v < -40 ? OPEN_X : 0));
    setDragging(false);
    suppressClick.current = d.moved;
  };

  const handleOpen = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (dx !== 0) {
      setDx(0);
      return;
    }
    haptic('light');
    onOpen(climb);
  };

  return (
    <div className={cx(s.wrap, isNew && s.popIn)}>
      {onDelete ? (
        <button
          type="button"
          className={s.deleteBtn}
          tabIndex={dx === 0 ? -1 : 0}
          aria-hidden={dx === 0}
          onClick={(e) => {
            e.stopPropagation();
            haptic('medium');
            setDx(0);
            onDelete(climb);
          }}
        >
          删除
        </button>
      ) : null}

      <div
        role="button"
        tabIndex={0}
        className={cx(
          s.row,
          s[`row_${climb.result}`],
          dragging && s.dragging,
          dx !== 0 && s.swiped,
          hasVideo && !showStar && s.hasVideo,
          !hasVideo && showStar && s.hasStar,
          hasVideo && showStar && s.hasBoth,
        )}
        style={dx !== 0 ? { transform: `translateX(${dx}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={() => {
          if (drag.current?.active) onPointerEnd();
        }}
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
      >
        <GradeBadge
          grade={climb.grade}
          size="md"
          className={s.gradePill}
          style={GRADE_PILL_STYLE[climb.result]}
        />
        <div className={s.info}>
          <div className={s.line1}>
            <ResultSticker result={climb.result} />
            <span className={s.attempts}>{climb.attempts} 次</span>
            {climb.feel ? <span className={s.feelPill}>{FEEL_LABEL[climb.feel]}</span> : null}
            {climb.holdColor ? (
              <span
                className={cx(s.holdDot, holdColorCls(climb.holdColor))}
                style={holdColorStyle(climb.holdColor)}
                aria-hidden="true"
              />
            ) : null}
            <span className={s.time}>{formatClock(climb.createdAt)}</span>
          </div>
          <div className={s.line2}>
            {climb.name ? <span className={s.name}>{climb.name}</span> : <span className={s.sub}>{SUBLINE[climb.result]}</span>}
            {climb.note ? <span className={s.note}>· {climb.note}</span> : null}
          </div>
        </div>
        {!hasVideo && !showStar ? <ChevronRightIcon size={18} className={s.chevron} /> : null}
        <span className="sr-only">,点击编辑</span>
      </div>

      {showStar && onToggleStar ? (
        <button
          type="button"
          className={cx(s.starBtn, climb.starred && s.starBtnOn, hasVideo && s.starBtnOffset)}
          style={{ transform: `translate(${dx}px, -50%)` }}
          aria-pressed={Boolean(climb.starred)}
          aria-label={climb.starred ? '取消标星在磨项目线' : '标星为在磨项目线'}
          onClick={() => {
            if (dx !== 0) {
              setDx(0);
              return;
            }
            haptic('light');
            onToggleStar(climb);
          }}
        >
          <span aria-hidden="true">{climb.starred ? '★' : '☆'}</span>
        </button>
      ) : null}

      {videoCount > 0 && onPlayVideo ? (
        <button
          type="button"
          className={s.videoBtn}
          style={{ transform: `translate(${dx}px, -50%)` }}
          onClick={() => {
            if (dx !== 0) {
              setDx(0);
              return;
            }
            haptic('light');
            onPlayVideo();
          }}
          aria-label={`播放这条线路的视频,共 ${videoCount} 段`}
        >
          {videoThumb ? (
            <img src={videoThumb} alt="" className={s.videoThumb} />
          ) : (
            <span className={s.videoFallback} aria-hidden="true">片</span>
          )}
          {videoCount > 1 ? <em className={s.videoCount}>{videoCount}</em> : null}
        </button>
      ) : null}
    </div>
  );
}
