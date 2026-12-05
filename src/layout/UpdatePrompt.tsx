import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import s from './UpdatePrompt.module.css';

/** 新版本提示。不自动刷新:用户可能正在记线路,由他自己决定什么时候换。 */
export default function UpdatePrompt() {
  const [apply, setApply] = useState<null | (() => void)>(null);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const update = registerSW({
      onNeedRefresh() {
        setApply(() => () => void update(true));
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
