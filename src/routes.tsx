// 路由表 —— 主控维护,Phase 0 后冻结。各页面默认导出自 src/pages/*/index.tsx。
import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import AppShell from '@/layout/AppShell';
import HomePage from '@/pages/Home';
import LogPage from '@/pages/Log';
import HistoryPage from '@/pages/History';
import SessionDetailPage from '@/pages/SessionDetail';
import StatsPage from '@/pages/Stats';
import NotFoundPage, { RouteErrorPage } from '@/pages/NotFound';

// W1 设计系统验收页(不进底部导航)。懒加载成独立 chunk,不影响首屏包体积。
const DevUiPage = lazy(() => import('@/ui/dev/UiShowcase'));
// 「我的」是二级页,懒加载拆出主包,避免首屏为它买单。
const MePage = lazy(() => import('@/pages/Me'));
// 设置页从首页齿轮进入,同样不进首屏。
const SettingsPage = lazy(() => import('@/pages/Settings'));
// 徽章/分析/攀岩搭子是二级页,图表与图标较重,拆成独立 chunk;首屏四页保持同步。
const BadgesPage = lazy(() => import('@/pages/Badges'));
const InsightsPage = lazy(() => import('@/pages/Insights'));
const ReportPage = lazy(() => import('@/pages/Report'));
const YearReportPage = lazy(() => import('@/pages/YearReport'));
const CalendarPage = lazy(() => import('@/pages/Calendar'));
const VideosPage = lazy(() => import('@/pages/Videos'));
const CommunityPage = lazy(() => import('@/pages/Community'));

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    // 运行时错误(渲染/懒加载 chunk 失败)的中文兜底;错误只在 DEV 打控制台
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/history', element: <HistoryPage /> },
      { path: '/log', element: <LogPage /> },
      { path: '/stats', element: <StatsPage /> },
      { path: '/community', element: <Suspense fallback={null}><CommunityPage /></Suspense> },
      { path: '/badges', element: <Suspense fallback={null}><BadgesPage /></Suspense> },
      { path: '/me', element: <Suspense fallback={null}><MePage /></Suspense> },
      { path: '/session/:id', element: <SessionDetailPage /> },
      { path: '/report/:ym', element: <Suspense fallback={null}><ReportPage /></Suspense> },
      { path: '/year/:year', element: <Suspense fallback={null}><YearReportPage /></Suspense> },
      { path: '/calendar', element: <Suspense fallback={null}><CalendarPage /></Suspense> },
      { path: '/videos', element: <Suspense fallback={null}><VideosPage /></Suspense> },
      { path: '/insights', element: <Suspense fallback={null}><InsightsPage /></Suspense> },
      { path: '/settings', element: <Suspense fallback={null}><SettingsPage /></Suspense> },
      { path: '/dev/ui', element: <Suspense fallback={null}><DevUiPage /></Suspense> },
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
