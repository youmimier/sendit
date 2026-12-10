import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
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

export default function Sheet({ open, onClose, title, subtitle, children, footer, dismissible = true, surface = 'paper', className }: SheetProps) {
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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);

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
      if (items.length === 0) { e.preventDefault(); root.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !(active instanceof Node) || !root.contains(active) || active === root;
      if (e.shiftKey) {
        if (outside || active === first) { e.preventDefault(); last.focus(); }
      } else if (outside || active === last) {
        e.preventDefault(); first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="si-sheet-root">
      <div className="si-sheet-bd" onClick={dismissible ? onClose : undefined} aria-hidden="true" />
      <div
        ref={panelRef}
        className={cx('si-sheet-panel', className)}
        data-surface={surface}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        <div className="si-sheet-grab" aria-hidden="true" />
        {(title || dismissible) && (
          <header className="si-sheet-head">
            <div className="si-sheet-ht">
              {title && <h2 className="si-sheet-title">{title}</h2>}
              {subtitle && <p className="si-sheet-sub">{subtitle}</p>}
            </div>
            {dismissible && (
              <button type="button" className="si-sheet-close" onClick={onClose} aria-label="关闭">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </header>
        )}
        <div className="si-sheet-body">{children}</div>
        {footer && <footer className="si-sheet-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
