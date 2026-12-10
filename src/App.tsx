import { RouterProvider } from 'react-router-dom';
import { router } from './routes';

export default function App() {
  // 显式关闭 v7_startTransition：所有主 Tab 与站内链接同步直出、点击即切（且消除 v6 future-flag 警告）
  return <RouterProvider router={router} future={{ v7_startTransition: false }} />;
}
