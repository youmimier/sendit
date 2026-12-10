import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type ToastTone = 'accent' | 'send' | 'flash' | 'danger' | 'neutral' | 'neon' | 'orange' | 'paper';

export interface ToastOptions {
  tone?: ToastTone;
  duration?: number;
}

type ToastFn = (message: string, options?: ToastOptions) => void;
interface ToastItem { id: number; message: string; tone: ToastTone; }

const ToastCtx = createContext<ToastFn | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);

  const push = useCallback<ToastFn>((message, options) => {
    const id = ++seq.current;
    const tone = options?.tone ?? 'accent';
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
          <div className="si-toast-stack" role="status" aria-live="polite">
            {items.map((i) => (
              <div key={i.id} className="si-toast" data-tone={i.tone}>{i.message}</div>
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
