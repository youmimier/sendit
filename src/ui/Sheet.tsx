import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { useLockBodyScroll } from './useLockBodyScroll';
import s from './Sheet.module.css';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** 点遮罩 / 按 Esc 是否可关 */
  dismissible?: boolean;
  className?: string;
}

/** 底部弹层:从下往上滑出,纸白底 + 黑边。 */
export default function Sheet({ open, onClose, title, subtitle, children, footer, dismissible = true, className }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useLockBodyScroll(open);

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
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className={s.root}>
      <div
        className={s.backdrop}
        onClick={dismissible ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        className={cx(s.panel, className)}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        <div className={s.grabber} aria-hidden="true" />
        {(title || dismissible) && (
          <header className={s.head}>
            <div className={s.headText}>
              {title && <h2 className={s.title}>{title}</h2>}
              {subtitle && <p className={s.subtitle}>{subtitle}</p>}
            </div>
            {dismissible && (
              <button type="button" className={s.close} onClick={onClose} aria-label="关闭">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="3.4" strokeLinecap="square" />
                </svg>
              </button>
            )}
          </header>
        )}
        <div className={s.body}>{children}</div>
        {footer && <footer className={s.footer}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
