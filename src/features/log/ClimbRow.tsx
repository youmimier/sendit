import { useRef, useState } from 'react';
import type { Climb } from '@/types';
import GradeBadge from '@/ui/GradeBadge';
import { ChevronRightIcon, formatClock, holdColorCls, ResultSticker } from './ui';
import s from './ClimbRow.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');
const OPEN_X = -88;

const SUBLINE: Record<Climb['result'], string> = {
  send: '磨上去了',
  flash: '一把过',
  project: '还在磨',
};

export interface ClimbRowProps {
  climb: Climb;
  onOpen: (climb: Climb) => void;
  onDelete?: (climb: Climb) => void;
}

/** 线路行:点开编辑;左滑露出删除。删除入口同时保留在编辑弹层里(可无障碍访问)。 */
export default function ClimbRow({ climb, onOpen, onDelete }: ClimbRowProps) {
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
        drag.current = null; // 纵向滚动,交还给浏览器
        return;
      }
      if (Math.abs(mx) < 10 || Math.abs(mx) <= Math.abs(my)) return;
      d.active = true;
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        /* 某些环境(合成事件)不支持捕获,退化为普通事件即可 */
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
    onOpen(climb);
  };

  return (
    <div className={s.wrap}>
      {onDelete ? (
        <button
          type="button"
          className={s.deleteBtn}
          tabIndex={dx === 0 ? -1 : 0}
          aria-hidden={dx === 0}
          onClick={(e) => {
            e.stopPropagation();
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
        )}
        style={{ transform: `translateX(${dx}px)` }}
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
            onOpen(climb);
          }
        }}
      >
        <GradeBadge grade={climb.grade} size="md" />
        <div className={s.info}>
          <div className={s.line1}>
            <ResultSticker result={climb.result} size="sm" />
            <span className={s.attempts}>×{climb.attempts}</span>
            {climb.holdColor ? (
              <span className={cx(s.holdDot, holdColorCls(climb.holdColor))} aria-hidden="true" />
            ) : null}
            <span className={s.time}>{formatClock(climb.createdAt)}</span>
          </div>
          <div className={s.line2}>
            {climb.name ? <span className={s.name}>{climb.name}</span> : <span className={s.sub}>{SUBLINE[climb.result]}</span>}
            {climb.note ? <span className={s.note}>· {climb.note}</span> : null}
          </div>
        </div>
        <ChevronRightIcon size={18} className={s.chevron} />
        {/* 可见文字已经有了难度/结果/次数/时间,这里只补动作提示 */}
        <span className="sr-only">,点击编辑</span>
      </div>
    </div>
  );
}
