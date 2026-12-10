import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './store'; // 确保 store 尽早水合,并暴露 window.__store 供控制台调试
import App from './App';
import { prefetchSecondaryRoutes } from './routes';

// 解锁 iOS Safari / WebKit 的即时 :active 按压反馈（无此监听时 iOS 点击无按压态）
document.addEventListener('touchstart', () => {}, { passive: true });

// 发版后若旧缓存页面点击懒加载二级页撞到旧 chunk 404，自动刷新拉取新版（防死循环限 1 次/10秒）
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem('sendit:preload-reload') || '0');
    if (now - last > 10_000) {
      sessionStorage.setItem('sendit:preload-reload', String(now));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

prefetchSecondaryRoutes();
