import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
import { haptic } from './haptic';
import { useLockBodyScroll } from './useLockBodyScroll';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const EXIT_MS = 170;

/** Apple iOS 原生精致弹窗：毛玻璃质感 + 弹簧缩放进出动画。 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText = '确定',
  cancelText = '再想想',
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useLockBodyScroll(rendered);

  useEffect(() => {
    if (open) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      timerRef.current = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, EXIT_MS);
    }
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!rendered || typeof document === 'undefined') return null;

  return createPortal(
    <div className="si-dlg-root" data-closing={closing ? 'true' : undefined}>
      <div className="si-dlg-bd" onClick={onCancel} aria-hidden="true" />
      <div className="si-dlg" role="alertdialog" aria-modal="true" aria-label={title}>
        <span className="si-dlg-tag" data-danger={danger ? 'true' : undefined} aria-hidden="true">
          {danger ? '⚠ 小心' : '确认一下'}
        </span>
        <h2 className="si-dlg-title">{title}</h2>
        {message && <div className="si-dlg-msg">{message}</div>}
        <div className="si-dlg-act">
          <Button
            variant="ghost"
            size="md"
            full
            onClick={() => {
              haptic('light');
              onCancel();
            }}
          >
            {cancelText}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="md"
            full
            onClick={() => {
              haptic(danger ? 'heavy' : 'medium');
              onConfirm();
            }}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
