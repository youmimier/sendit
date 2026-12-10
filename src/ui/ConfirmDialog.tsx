import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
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

export default function ConfirmDialog({
  open, title, message, confirmText = '确定', cancelText = '再想想', danger, onConfirm, onCancel,
}: ConfirmDialogProps) {
  useLockBodyScroll(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="si-dlg-root">
      <div className="si-dlg-bd" onClick={onCancel} aria-hidden="true" />
      <div className="si-dlg" role="alertdialog" aria-modal="true" aria-label={title}>
        <span className="si-dlg-tag" aria-hidden="true">{danger ? '⚠ 小心' : '确认一下'}</span>
        <h2 className="si-dlg-title">{title}</h2>
        {message && <div className="si-dlg-msg">{message}</div>}
        <div className="si-dlg-act">
          <Button variant="ghost" size="md" full onClick={onCancel}>{cancelText}</Button>
          <Button variant={danger ? 'danger' : 'primary'} size="md" full onClick={onConfirm}>{confirmText}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
