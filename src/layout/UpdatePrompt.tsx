import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useStore } from '@/store';
import s from './UpdatePrompt.module.css';

/** 新版本自动生效提示：空闲时随新 SW 切管自动刷新；若正在记线路，改为底部胶囊由用户决定何时刷新。 */
export default function UpdatePrompt() {
  const [apply, setApply] = useState<null | (() => void)>(null);

  useEffect(() => {
    if (import.meta.env.DEV) return;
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
        // 每次切回前台主动检查一次新版本，保证实时同步线上构建
        const check = () => {
          if (document.visibilityState === 'visible') {
            void reg.update().catch(() => {});
          }
        };
        document.addEventListener('visibilitychange', check);
      },
    });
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
