import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { decodeSharedSession, extractShareTokenFromHash, type SharedSession } from '@/lib/shareLink';
import { ToastProvider, cx } from '@/ui';
import { haptic } from '@/ui/haptic';
import { getLiteSport } from '@/sports/summaryLite';
import { checkLiteDueReminders } from '@/sports/scheduleLite';
import BottomNav from './BottomNav';
import UpdatePrompt from './UpdatePrompt';
import StorageWatcher from './StorageWatcher';
import s from './AppShell.module.css';

const SharedSessionSheet = lazy(() => import('@/features/share/SharedSessionSheet'));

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

type RouteMotion = 'push' | 'pop' | 'tab' | 'modal' | 'fade';

const TAB_ORDER: Record<string, number> = {
  '/': 0,
  '/sports': 1,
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
    return 'tab';
  }
  if (navType === 'POP') return 'pop';
  return 'push';
}

function readSharedFromLocation(): SharedSession | null {
  if (typeof window === 'undefined') return null;
  const token = extractShareTokenFromHash(window.location.hash);
  return token ? decodeSharedSession(token) : null;
}

/** 全局外壳：阳光环境光 + iOS 方向感知页面切换 + 左边缘右滑返回 + 只读分享卡 + Apple 悬浮毛玻璃导航。 */
export default function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const navType = useNavigationType();
  const prevPathRef = useRef<string | null>(null);
  const motion = computeMotion(prevPathRef.current, pathname, navType);

  const [immersiveCount, setImmersiveCount] = useState(0);
  const immersive = immersiveCount > 0;
  const [sharedSession, setSharedSession] = useState<SharedSession | null>(() => readSharedFromLocation());

  // iOS 左边缘右滑返回手势状态（仅二级页启用，不干扰主 Tab 与年报横滑）
  const [edgePull, setEdgePull] = useState(0);
  const edgeStartRef = useRef<{ x: number; y: number } | null>(null);
  const canEdgeBack =
    !immersive
    && TAB_ORDER[pathname] === undefined
    && !pathname.startsWith('/year/');

  const enter = useCallback(() => setImmersiveCount((c) => c + 1), []);
  const leave = useCallback(() => setImmersiveCount((c) => Math.max(0, c - 1)), []);

  const api = useMemo<ImmersiveApi>(() => ({ immersive, enter, leave }), [immersive, enter, leave]);

  useEffect(() => {
    const onHashChange = () => {
      const next = readSharedFromLocation();
      if (next) setSharedSession(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 全局后台监测到点的运动日程提醒（通知授权后自动推送并镜像至手表）
  useEffect(() => {
    const run = () => {
      void checkLiteDueReminders((sp) => getLiteSport(sp).name);
    };
    run();
    const timer = window.setInterval(run, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const closeShared = useCallback(() => {
    setSharedSession(null);
    if (typeof window !== 'undefined' && extractShareTokenFromHash(window.location.hash)) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    setEdgePull(0);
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

  const onTouchStart = (e: React.TouchEvent) => {
    if (!canEdgeBack || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX <= 24) {
      edgeStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const start = edgeStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = Math.abs(t.clientY - start.y);
    if (dy > 40) {
      edgeStartRef.current = null;
      if (edgePull !== 0) setEdgePull(0);
      return;
    }
    if (dx > 14) {
      setEdgePull(Math.min(1, dx / 72));
    }
  };

  const onTouchEnd = () => {
    if (!edgeStartRef.current && edgePull === 0) return;
    const triggered = edgePull >= 0.92;
    edgeStartRef.current = null;
    if (edgePull !== 0) setEdgePull(0);
    if (triggered && canEdgeBack) {
      haptic('light');
      if (window.history.length > 1) navigate(-1);
      else navigate('/');
    }
  };

  return (
    <ImmersiveCtx.Provider value={api}>
      <ToastProvider>
        <div
          className={s.shell}
          onTouchStart={canEdgeBack ? onTouchStart : undefined}
          onTouchMove={canEdgeBack ? onTouchMove : undefined}
          onTouchEnd={canEdgeBack ? onTouchEnd : undefined}
          onTouchCancel={canEdgeBack ? onTouchEnd : undefined}
        >
          <div className={s.ambient} aria-hidden="true" />
          {edgePull > 0.12 ? (
            <div
              className={s.edgeBackIndicator}
              style={{
                opacity: Math.min(1, edgePull * 1.15),
                transform: `translate3d(${Math.round(edgePull * 22 - 12)}px, -50%, 0) scale(${0.86 + edgePull * 0.14})`,
              }}
              aria-hidden="true"
            >
              ‹
            </div>
          ) : null}
          <main className={cx(s.main, immersive && s.immersive)}>
            <div key={pathname} className={s.routeFrame} data-motion={motion}>
              <Outlet />
            </div>
          </main>
          {!immersive && <BottomNav />}
          <UpdatePrompt />
          <StorageWatcher />
          {sharedSession ? (
            <Suspense fallback={null}>
              <SharedSessionSheet session={sharedSession} onClose={closeShared} />
            </Suspense>
          ) : null}
        </div>
      </ToastProvider>
    </ImmersiveCtx.Provider>
  );
}
