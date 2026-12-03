import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ToastProvider } from '@/ui/Toast';
import BottomNav from './BottomNav';
import s from './AppShell.module.css';

// 开发态设计系统验收页:访问 /?ui 查看 src/ui 全部原语(不占正式路由,不进导航)。
// DEV 条件在构建时静态替换为 false,生产包不会包含这份代码。
const UiShowcase = import.meta.env.DEV ? lazy(() => import('@/ui/dev/UiShowcase')) : null;
const showUi = !!UiShowcase && new URLSearchParams(window.location.search).has('ui');

/** 全局外壳:内容区 + 噪点纹理 + 底部导航。默认导出名与 <Outlet/> 用法保持不变。 */
export default function AppShell() {
  return (
    <ToastProvider>
      <div className={s.shell}>
        <div className={s.grain} aria-hidden="true" />
        <main className={s.main}>
          {showUi && UiShowcase ? (
            <Suspense fallback={null}>
              <UiShowcase />
            </Suspense>
          ) : (
            <Outlet />
          )}
        </main>
        <BottomNav />
      </div>
    </ToastProvider>
  );
}
