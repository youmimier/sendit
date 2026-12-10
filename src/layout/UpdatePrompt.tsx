import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useStore } from '@/store';
import s from './UpdatePrompt.module.css';

/** 新版本自动生效提示：空闲时随新 SW 切管自动刷新，避免旧页残留失效 chunk；记线路中则延后由用户触发。 */
export default function UpdatePrompt() {
  const [apply, setApply] = useState<null | (() => void)>(null);

  useEffect(() => {
    if (import.meta.env.DEV) return;

    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    const hadController = Boolean(sw?.controller);
    const onControllerChange = () => {
      if (!hadController) return;
      const hasActive = Boolean(useStore.getState().activeSessionId);
      if (hasActive) {
        setApply(() => () => window.location.reload());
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
      window.location.reload();
    };
    sw?.addEventListener('controllerchange', onControllerChange);

    let cleanupVis: (() => void) | undefined;
    const update = registerSW({
      immediate: true,
      onNeedRefresh() {
        const hasActive = Boolean(useStore.getState().activeSessionId);
        if (!hasActive) {
          void update(true);
        } else {
          setApply(() => () => void update(true));
        }
      },
      onRegisteredSW(_swUrl, reg) {
        if (!reg) return;
        // 打开页面立即检查一次新版本，切回前台再次检查，确保手机端实时拿到最新构建
        void reg.update().catch(() => {});
        const check = () => {
          if (document.visibilityState === 'visible') {
            void reg.update().catch(() => {});
          }
        };
        document.addEventListener('visibilitychange', check);
        cleanupVis = () => document.removeEventListener('visibilitychange', check);
      },
    });

    return () => {
      sw?.removeEventListener('controllerchange', onControllerChange);
      cleanupVis?.();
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
