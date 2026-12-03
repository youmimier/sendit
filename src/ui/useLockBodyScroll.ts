import { useEffect } from 'react';

let lockCount = 0;
let prevOverflow = '';

/**
 * 弹层打开时锁住页面滚动;复原时保留原有 overflow。
 * 同时在 body 上标记 data-sheet-open,供 Toast 等全局浮层避让弹层底部操作。
 */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return;
    if (lockCount === 0) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.body.dataset.sheetOpen = 'true';
    }
    lockCount += 1;
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = prevOverflow;
        delete document.body.dataset.sheetOpen;
      }
    };
  }, [locked]);
}
