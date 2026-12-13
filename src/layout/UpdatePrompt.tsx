import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useStore } from '@/store';
import s from './UpdatePrompt.module.css';

function isActivelyLoggingNow(): boolean {
  const hasActive = Boolean(useStore.getState().activeSessionId);
  if (!hasActive || typeof window === 'undefined') return false;
  // 只有用户此刻正在 /log 页面专注记录线路时才延后自动刷新，避免遗忘的旧场次长期阻断手机端更新
  return window.location.pathname.endsWith('/log');
}

async function hardReloadLatest(): Promise<void> {
  try {
    if ('caches' in window) {
      await window.caches.delete('sendit-pages');
    }
  } catch {
    // ignore
  }
  window.location.reload();
}

/** 新版本自动生效提示：空闲时随新 SW 切管自动刷新，避免旧页残留失效 chunk；仅在 /log 正在记线时延后由用户触发。 */
export default function UpdatePrompt() {
  const [apply, setApply] = useState<null | (() => void)>(null);

  useEffect(() => {
    if (import.meta.env.DEV) return;

    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    const hadController = Boolean(sw?.controller);
    const onControllerChange = () => {
      if (!hadController) return;
      if (isActivelyLoggingNow()) {
        setApply(() => () => void hardReloadLatest());
        return;
      }
      try {
        const now = Date.now();
        const last = Number(sessionStorage.getItem('sendit:sw-reload') || '0');
        if (now - last < 15_000) return;
        sessionStorage.setItem('sendit:sw-reload', String(now));
      } catch {
        // 忽略隐身模式 storage 限制
      }
      void hardReloadLatest();
    };
    sw?.addEventListener('controllerchange', onControllerChange);

    let cleanupListeners: (() => void) | undefined;
    const update = registerSW({
      immediate: true,
      onNeedRefresh() {
        if (!isActivelyLoggingNow()) {
          void update(true);
        } else {
          setApply(() => () => void update(true));
        }
      },
      onRegisteredSW(_swUrl, reg) {
        if (!reg) return;
        const triggerCheck = () => {
          void reg.update().catch(() => {});
        };
        triggerCheck();
        const onVis = () => {
          if (document.visibilityState === 'visible') triggerCheck();
        };
        const onPageShow = (e: PageTransitionEvent) => {
          if (e.persisted) triggerCheck();
        };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('pageshow', onPageShow);
        cleanupListeners = () => {
          document.removeEventListener('visibilitychange', onVis);
          window.removeEventListener('pageshow', onPageShow);
        };
      },
    });

    return () => {
      sw?.removeEventListener('controllerchange', onControllerChange);
      cleanupListeners?.();
    };
  }, []);

  if (!apply) return null;
  return (
    <div className={s.bar} role="status">
      <span className={s.text}>有新版本了</span>
      <button type="button" className={s.go} onClick={apply}>刷新换新</button>
      <button type="button" className={s.later} onClick={() => setApply(null)} aria-label="稍后再说">×</button>
    </div>
  );
}
