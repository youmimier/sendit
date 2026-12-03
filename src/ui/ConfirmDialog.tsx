import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
import { useLockBodyScroll } from './useLockBodyScroll';
import s from './ConfirmDialog.module.css';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** 危险操作:确认键用橙色 */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 二次确认弹窗。用于清空数据 / 载入演示数据这类覆盖性操作。 */
export default function ConfirmDialog({
  open, title, message, confirmText = '确定', cancelText = '再想想', danger, onConfirm, onCancel,
}: ConfirmDialogProps) {
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className={s.root}>
      <div className={s.backdrop} onClick={onCancel} aria-hidden="true" />
      <div className={s.dialog} role="alertdialog" aria-modal="true" aria-label={title}>
        <span className={s.tag} aria-hidden="true">{danger ? '⚠ 小心' : '确认一下'}</span>
        <h2 className={s.title}>{title}</h2>
        {message && <div className={s.message}>{message}</div>}
        <div className={s.actions}>
          <Button variant="ghost" size="md" full onClick={onCancel}>{cancelText}</Button>
          <Button variant={danger ? 'orange' : 'neon'} size="md" full onClick={onConfirm}>{confirmText}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
