import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type ToastTone = 'accent' | 'send' | 'flash' | 'danger' | 'neutral' | 'neon' | 'orange' | 'paper';

export interface ToastOptions {
  tone?: ToastTone;
  duration?: number;
}

type ToastFn = (message: string, options?: ToastOptions) => void;
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  leaving?: boolean;
}

const ToastCtx = createContext<ToastFn | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);

  const push = useCallback<ToastFn>((message, options) => {
    const id = ++seq.current;
    const tone = options?.tone ?? 'accent';
    const duration = options?.duration ?? 2600;
    setItems((list) => [...list.slice(-2), { id, message, tone }]);

    const leaveT = window.setTimeout(() => {
      setItems((list) => list.map((i) => (i.id === id ? { ...i, leaving: true } : i)));
    }, Math.max(400, duration - 220));

    const removeT = window.setTimeout(() => {
      setItems((list) => list.filter((i) => i.id !== id));
    }, duration);

    timers.current.push(leaveT, removeT);
  }, []);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="si-toast-wrap si-toast-stack" role="status" aria-live="polite">
            {items.map((i) => (
              <div
                key={i.id}
                className="si-toast"
                data-tone={i.tone}
                data-leaving={i.leaving ? 'true' : undefined}
              >
                <span className="si-toast-dot" aria-hidden="true" />
                <span>{i.message}</span>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </ToastCtx.Provider>
  );
}

export function useToast(): ToastFn {
  const ctx = useContext(ToastCtx);
  return ctx ?? ((message) => { if (import.meta.env.DEV) console.warn('[toast] 缺少 ToastProvider:', message); });
}
