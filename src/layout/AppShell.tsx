import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ToastProvider } from '@/ui/Toast';
import { cx } from '@/ui/cx';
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

/**
 * 专注模式开关（V5-B 记录中页面调用）：
 * 传入 true 时隐藏 BottomNav 并去掉底部导航留白；组件卸载或切回 false 时自动恢复。
 * 使用引用计数，避免路由切换或 StrictMode 下状态错乱。
 */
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

/** 读取当前是否处于专注模式 */
export function useIsImmersive(): boolean {
  return useContext(ImmersiveCtx)?.immersive ?? false;
}

/** 全局外壳:内容区 + 噪点纹理 + 底部导航 + 专注模式开关。默认导出名与 <Outlet/> 用法保持不变。 */
export default function AppShell() {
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
          <div className={s.grain} aria-hidden="true" />
          <main className={cx(s.main, immersive && s.immersive)}>
            <Outlet />
          </main>
          {!immersive && <BottomNav />}
          <UpdatePrompt />
          <StorageWatcher />
        </div>
      </ToastProvider>
    </ImmersiveCtx.Provider>
  );
}
