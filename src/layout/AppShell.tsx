import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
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

type RouteMotion = 'push' | 'pop' | 'tab-left' | 'tab-right' | 'modal' | 'fade';

const TAB_ORDER: Record<string, number> = {
  '/': 0,
  '/history': 1,
  '/log': 2,
  '/stats': 3,
  '/me': 4,
};

function computeMotion(prev: string | null, next: string, navType: string): RouteMotion {
  if (!prev || prev === next) return 'fade';
  if (next === '/log') return 'modal';
  const prevTab = TAB_ORDER[prev];
  const nextTab = TAB_ORDER[next];
  if (prevTab !== undefined && nextTab !== undefined) {
    return nextTab > prevTab ? 'tab-right' : 'tab-left';
  }
  if (navType === 'POP') return 'pop';
  return 'push';
}

/** 全局外壳：阳光环境光 + iOS 方向感知页面切换 + Apple 悬浮毛玻璃导航 + 专注模式开关。 */
export default function AppShell() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const prevPathRef = useRef<string | null>(null);
  const motion = computeMotion(prevPathRef.current, pathname, navType);

  const [immersiveCount, setImmersiveCount] = useState(0);
  const immersive = immersiveCount > 0;

  const enter = useCallback(() => setImmersiveCount((c) => c + 1), []);
  const leave = useCallback(() => setImmersiveCount((c) => Math.max(0, c - 1)), []);

  const api = useMemo<ImmersiveApi>(() => ({ immersive, enter, leave }), [immersive, enter, leave]);

  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    // 切换主 Tab 或进入新详情页时自动回到顶部，符合原生 iOS UINavigationController 体验
    if (prev && prev !== pathname && navType !== 'POP' && typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, [pathname, navType]);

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
            <div key={pathname} className={s.routeFrame} data-motion={motion}>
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
