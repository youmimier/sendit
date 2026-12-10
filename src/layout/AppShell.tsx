import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ToastProvider, cx } from '@/ui';
import BottomNav from './BottomNav';
import UpdatePrompt from './UpdatePrompt';
import StorageWatcher from './StorageWatcher';
import s from './AppShell.module.css';

interface ImmersiveApi {
  immersive: boolean;
  enter: () => void;
  leave: () => void;
}

const ImmersiveCtx = createContext<ImmersiveApi | null>(null);

export function useImmersive(active = true): void {
  const ctx = useContext(ImmersiveCtx);
  const enter = ctx?.enter;
  const leave = ctx?.leave;
  useEffect(() => {
    if (!enter || !leave || !active) return;
    enter();
    return () => leave();
  }, [active, enter, leave]);
}

export function useIsImmersive(): boolean {
  return useContext(ImmersiveCtx)?.immersive ?? false;
}

/** 全局外壳：阳光环境光 + 丝滑页面切换 + Apple 悬浮毛玻璃导航 + 专注模式开关。 */
export default function AppShell() {
  const { pathname } = useLocation();
  const [immersiveCount, setImmersiveCount] = useState(0);
  const immersive = immersiveCount > 0;

  const enter = useCallback(() => setImmersiveCount((c) => c + 1), []);
  const leave = useCallback(() => setImmersiveCount((c) => Math.max(0, c - 1)), []);

  const api = useMemo<ImmersiveApi>(() => ({ immersive, enter, leave }), [immersive, enter, leave]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (immersive) {
      document.body.dataset.immersive = 'true';
    } else {
      delete document.body.dataset.immersive;
    }
    return () => {
      delete document.body.dataset.immersive;
    };
  }, [immersive]);

  return (
    <ImmersiveCtx.Provider value={api}>
      <ToastProvider>
        <div className={s.shell}>
          <div className={s.ambient} aria-hidden="true" />
          <main className={cx(s.main, immersive && s.immersive)}>
            <div key={pathname} className={s.routeFrame}>
              <Outlet />
            </div>
          </main>
          {!immersive && <BottomNav />}
          <UpdatePrompt />
          <StorageWatcher />
        </div>
      </ToastProvider>
    </ImmersiveCtx.Provider>
  );
}
