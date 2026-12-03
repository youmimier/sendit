// 路由表 —— 主控维护,Phase 0 后冻结。各页面默认导出自 src/pages/*/index.tsx。
import { createBrowserRouter } from 'react-router-dom';
import AppShell from '@/layout/AppShell';
import HomePage from '@/pages/Home';
import SettingsPage from '@/pages/Settings';
import LogPage from '@/pages/Log';
import HistoryPage from '@/pages/History';
import SessionDetailPage from '@/pages/SessionDetail';
import StatsPage from '@/pages/Stats';
import BadgesPage from '@/pages/Badges';
import ReportPage from '@/pages/Report';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/history', element: <HistoryPage /> },
      { path: '/log', element: <LogPage /> },
      { path: '/stats', element: <StatsPage /> },
      { path: '/badges', element: <BadgesPage /> },
      { path: '/session/:id', element: <SessionDetailPage /> },
      { path: '/report/:ym', element: <ReportPage /> },
      { path: '/settings', element: <SettingsPage /> },
    ],
  },
], {
  // 提前开启 v7 行为,消除控制台 future-flag 警告(QUALITY.md:无 warning)
  future: { v7_relativeSplatPath: true, v7_fetcherPersist: true, v7_normalizeFormMethod: true, v7_partialHydration: true, v7_skipActionErrorRevalidation: true },
});
