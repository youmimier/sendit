import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { haptic } from './haptic';
import { useLockBodyScroll } from './useLockBodyScroll';

export type SheetSurface = 'dark' | 'paper';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
  surface?: SheetSurface;
  className?: string;
}

const EXIT_MS = 210;

/** Apple iOS 原生底部抽屉：支持下拉跟手拖拽关闭（橡皮筋阻力 + 甩手速度判定）、丝滑退场动画与完整焦点圈。 */
export default function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dismissible = true,
  surface = 'paper',
  className,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<Element | null>(null);
  const closeTimer = useRef<number | null>(null);
  const dragRef = useRef<{ startY: number; startT: number; active: boolean } | null>(null);

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useLockBodyScroll(rendered);

  useEffect(() => {
    if (open) {
      if (closeTimer.current) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      setRendered(true);
      setClosing(false);
      setDragY(0);
      setDragging(false);
    } else if (rendered) {
      setClosing(true);
      closeTimer.current = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
        setDragY(0);
      }, EXIT_MS);
    }
    return () => {
      if (closeTimer.current) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, [open, rendered]);

  const requestClose = useCallback(() => {
    if (!dismissible || closing) return;
    haptic('light');
    onClose();
  }, [dismissible, closing, onClose]);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;
    const t = window.setTimeout(() => panelRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(t);
      if (lastFocus.current instanceof HTMLElement) lastFocus.current.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !dismissible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, requestClose]);

  // 焦点圈:aria-modal 的弹层里 Tab 不该跑到背后的页面上,首尾互跳
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const items = [...root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((el) => el.getClientRects().length > 0);
      if (items.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !(active instanceof Node) || !root.contains(active) || active === root;
      if (e.shiftKey) {
        if (outside || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (outside || active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const onDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dismissible || closing) return;
    if ((e.target as HTMLElement | null)?.closest('button, a, input, select, textarea')) return;
    dragRef.current = { startY: e.clientY, startT: performance.now(), active: true };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 降级忽略 */
    }
  };

  const onDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d?.active) return;
    const dy = e.clientY - d.startY;
    // 向上拖带 iOS 橡皮筋阻尼，向下拖 1:1 跟手
    setDragY(dy < 0 ? Math.max(-22, dy * 0.16) : dy);
  };

  const onDragEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d?.active) return;
    dragRef.current = null;
    setDragging(false);
    const dy = e.clientY - d.startY;
    const dt = Math.max(1, performance.now() - d.startT);
    const velocity = dy / dt; // px / ms
    if (dy > 90 || (dy > 32 && velocity > 0.45)) {
      requestClose();
    } else {
      setDragY(0);
    }
  };

  if (!rendered || typeof document === 'undefined') return null;

  const bdOpacity = dragY > 0 ? Math.max(0.15, 1 - dragY / 320) : undefined;

  return createPortal(
    <div className="si-sheet-root" data-closing={closing ? 'true' : undefined}>
      <div
        className="si-sheet-bd"
        style={bdOpacity !== undefined ? { opacity: bdOpacity } : undefined}
        onClick={dismissible ? requestClose : undefined}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        className={cx('si-sheet-panel', className)}
        data-surface={surface}
        data-dragging={dragging ? 'true' : undefined}
        style={
          dragY !== 0 && !closing
            ? { transform: `translate3d(0, ${dragY.toFixed(1)}px, 0)` }
            : undefined
        }
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        <div
          className="si-sheet-drag-zone"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <div className="si-sheet-grab" aria-hidden="true" />
          {(title || dismissible) && (
            <header className="si-sheet-head">
              <div className="si-sheet-ht">
                {title && <h2 className="si-sheet-title">{title}</h2>}
                {subtitle && <p className="si-sheet-sub">{subtitle}</p>}
              </div>
              {dismissible && (
                <button type="button" className="si-sheet-close" onClick={requestClose} aria-label="关闭">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </header>
          )}
        </div>
        <div className="si-sheet-body">{children}</div>
        {footer && <footer className="si-sheet-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
