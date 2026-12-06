import { Outlet } from 'react-router-dom';
import { ToastProvider } from '@/ui/Toast';
import BottomNav from './BottomNav';
import UpdatePrompt from './UpdatePrompt';
import StorageWatcher from './StorageWatcher';
import s from './AppShell.module.css';

/** 全局外壳:内容区 + 噪点纹理 + 底部导航。默认导出名与 <Outlet/> 用法保持不变。 */
export default function AppShell() {
  return (
    <ToastProvider>
      <div className={s.shell}>
        <div className={s.grain} aria-hidden="true" />
        <main className={s.main}>
          <Outlet />
        </main>
        <BottomNav />
        <UpdatePrompt />
        <StorageWatcher />
      </div>
    </ToastProvider>
  );
}
