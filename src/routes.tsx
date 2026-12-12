// 路由表 —— 主控维护。底部 5 个主 Tab（首页/历史/记录/数据/我的）全部同步直出，0ms 秒切不卡白屏。
import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import AppShell from '@/layout/AppShell';
import HomePage from '@/pages/Home';
import LogPage from '@/pages/Log';
import StatsPage from '@/pages/Stats';
import MePage from '@/pages/Me';
import NotFoundPage, { RouteErrorPage } from '@/pages/NotFound';

const loadSports = () => import('@/pages/Sports');
const loadHistory = () => import('@/pages/History');
const loadSessionDetail = () => import('@/pages/SessionDetail');
const loadBadges = () => import('@/pages/Badges');
const loadSettings = () => import('@/pages/Settings');
const loadInsights = () => import('@/pages/Insights');

// 二级页面懒加载拆出主包，保持首屏轻量；附柔和过渡占位，避免慢网白屏。
const HistoryPage = lazy(loadHistory);
const SessionDetailPage = lazy(loadSessionDetail);
const DevUiPage = lazy(() => import('@/ui/dev/UiShowcase'));
const SettingsPage = lazy(loadSettings);
const BadgesPage = lazy(loadBadges);
const InsightsPage = lazy(loadInsights);
const ReportPage = lazy(() => import('@/pages/Report'));
const YearReportPage = lazy(() => import('@/pages/YearReport'));
const CalendarPage = lazy(() => import('@/pages/Calendar'));
const VideosPage = lazy(() => import('@/pages/Videos'));
const CommunityPage = lazy(() => import('@/pages/Community'));
const WatchModePage = lazy(() => import('@/pages/WatchMode'));
const SportsHubPage = lazy(loadSports);
const SchedulePage = lazy(() => import('@/pages/Schedule'));

let prefetched = false;
/** 首屏交互稳定后错峰空闲预取高频页（运动中心/场次详情/徽章/设置），避免与首屏点击抢主线程。 */
export function prefetchSecondaryRoutes(): void {
  if (prefetched || typeof window === 'undefined') return;
  prefetched = true;
  const loaders = [loadSports, loadSessionDetail, loadBadges, loadSettings, loadInsights];
  const schedule = (fn: () => void, delay: number) => {
    window.setTimeout(() => {
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof win.requestIdleCallback === 'function') {
        win.requestIdleCallback(fn, { timeout: 2500 });
      } else {
        fn();
      }
    }, delay);
  };
  loaders.forEach((load, idx) => {
    schedule(() => { void load().catch(() => {}); }, 2200 + idx * 450);
  });
}

const RouteFallback = (
  <div className="si-route-loading" aria-busy="true" aria-label="正在加载页面">
    <div className="si-skel si-skel-head" />
    <div className="si-skel si-skel-hero" />
    <div className="si-skel si-skel-row" />
    <div className="si-skel si-skel-row" />
  </div>
);

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    // 运行时错误(渲染/懒加载 chunk 失败)的中文兜底;错误只在 DEV 打控制台
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/history', element: <Suspense fallback={RouteFallback}><HistoryPage /></Suspense> },
      { path: '/log', element: <LogPage /> },
      { path: '/stats', element: <StatsPage /> },
      { path: '/me', element: <MePage /> },
      { path: '/session/:id', element: <Suspense fallback={RouteFallback}><SessionDetailPage /></Suspense> },
      { path: '/community', element: <Suspense fallback={RouteFallback}><CommunityPage /></Suspense> },
      { path: '/sports', element: <Suspense fallback={RouteFallback}><SportsHubPage /></Suspense> },
      { path: '/schedule', element: <Suspense fallback={RouteFallback}><SchedulePage /></Suspense> },
      { path: '/badges', element: <Suspense fallback={RouteFallback}><BadgesPage /></Suspense> },
      { path: '/report/:ym', element: <Suspense fallback={RouteFallback}><ReportPage /></Suspense> },
      { path: '/year/:year', element: <Suspense fallback={RouteFallback}><YearReportPage /></Suspense> },
      { path: '/calendar', element: <Suspense fallback={RouteFallback}><CalendarPage /></Suspense> },
      { path: '/videos', element: <Suspense fallback={RouteFallback}><VideosPage /></Suspense> },
      { path: '/insights', element: <Suspense fallback={RouteFallback}><InsightsPage /></Suspense> },
      { path: '/settings', element: <Suspense fallback={RouteFallback}><SettingsPage /></Suspense> },
      { path: '/watch', element: <Suspense fallback={RouteFallback}><WatchModePage /></Suspense> },
      { path: '/dev/ui', element: <Suspense fallback={RouteFallback}><DevUiPage /></Suspense> },
      // 兜底路由:未知路径正常渲染中文页,不走错误边界(控制台不留英文报错)
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], {
  // 子路径部署(GitHub Pages)时 BASE_URL 是 /sendit/,默认 /
  basename: import.meta.env.BASE_URL,
  // 提前开启 v7 行为,消除控制台 future-flag 警告(QUALITY.md:无 warning)
  future: { v7_relativeSplatPath: true, v7_fetcherPersist: true, v7_normalizeFormMethod: true, v7_partialHydration: true, v7_skipActionErrorRevalidation: true },
});
