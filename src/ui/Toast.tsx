import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import s from './Toast.module.css';

export type ToastTone = 'neon' | 'orange' | 'paper';

export interface ToastOptions {
  tone?: ToastTone;
  /** 毫秒,默认 2600 */
  duration?: number;
}

type ToastFn = (message: string, options?: ToastOptions) => void;

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastCtx = createContext<ToastFn | null>(null);

/** 全局轻提示。挂载在 AppShell,页面里用 useToast() 发消息。 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);

  const push = useCallback<ToastFn>((message, options) => {
    const id = ++seq.current;
    const tone = options?.tone ?? 'neon';
    setItems((list) => [...list.slice(-2), { id, message, tone }]);
    const t = window.setTimeout(() => {
      setItems((list) => list.filter((i) => i.id !== id));
    }, options?.duration ?? 2600);
    timers.current.push(t);
  }, []);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className={s.stack} role="status" aria-live="polite">
            {items.map((i) => (
              <div key={i.id} className={cx(s.toast, s[i.tone])}>
                {i.message}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </ToastCtx.Provider>
  );
}

/** 发一条轻提示;不在 ToastProvider 内时退化为 console.warn,不崩。 */
export function useToast(): ToastFn {
  const ctx = useContext(ToastCtx);
  return (
    ctx ??
    ((message) => {
      if (import.meta.env.DEV) console.warn('[toast] 缺少 ToastProvider:', message);
    })
  );
}
