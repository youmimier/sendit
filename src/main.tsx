import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import { initTheme } from './lib/theme';
import { initSoundUnlock } from './lib/sound';
import './store'; // 确保 store 尽早水合,并暴露 window.__store 供控制台调试
import App from './App';
import { prefetchSecondaryRoutes } from './routes';

// 首帧挂载前应用用户或系统主题，避免深浅色闪屏
initTheme();
// 首次交互即刻唤醒 Web Audio 硬件，确保 iOS Safari 首次点击即有清脆音效
initSoundUnlock();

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
