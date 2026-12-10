import type { MouseEvent, ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { cx } from '@/ui/cx';
import { haptic } from '@/ui/haptic';
import s from './BottomNav.module.css';

interface Item {
  to: string;
  label: string;
  icon: (active: boolean) => ReactNode;
  end?: boolean;
  also?: string[];
}

const HomeIcon = (active: boolean) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path
      d="M3.8 10.6 11.2 4.3a1.3 1.3 0 0 1 1.6 0l7.4 6.3a1.2 1.2 0 0 1 .4.9v7.8a1.7 1.7 0 0 1-1.7 1.7h-4.4v-5.6a1.5 1.5 0 0 0-1.5-1.5h-2a1.5 1.5 0 0 0-1.5 1.5V21H5.1a1.7 1.7 0 0 1-1.7-1.7v-7.8c0-.35.15-.68.4-.9Z"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={active ? 1.6 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const HistoryIcon = (active: boolean) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill={active ? 'currentColor' : 'none'}
      fillOpacity={active ? 0.14 : 0}
      stroke="currentColor"
      strokeWidth="2"
    />
    <path d="M12 7.5V12l3.2 2" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const StatsIcon = (active: boolean) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <rect x="4" y="12.5" width="4" height="7.5" rx="2" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
    <rect x="10" y="5" width="4" height="15" rx="2" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
    <rect x="16" y="9" width="4" height="11" rx="2" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
  </svg>
);

const MeIcon = (active: boolean) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle cx="12" cy="8" r="3.8" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
    <path
      d="M4.8 20c.5-3.9 3.6-6.2 7.2-6.2s6.7 2.3 7.2 6.2"
      fill={active ? 'currentColor' : 'none'}
      fillOpacity={active ? 0.16 : 0}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const items: Item[] = [
  { to: '/', label: '首页', icon: HomeIcon, end: true },
  { to: '/history', label: '历史', icon: HistoryIcon, also: ['/calendar', '/session/'] },
  { to: '/log', label: '记录', icon: () => null },
  { to: '/stats', label: '数据', icon: StatsIcon, also: ['/report/', '/year/'] },
  { to: '/me', label: '我的', icon: MeIcon, also: ['/badges', '/community', '/videos', '/insights', '/settings'] },
];

/** Apple iOS 18 风格悬浮毛玻璃底栏 + 中央大香蕉雕塑金「＋」按钮。 */
export default function BottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const hasActive = useStore((st) => {
    const id = st.activeSessionId;
    return Boolean(id) && st.sessions.some((x) => x.id === id && !x.endedAt);
  });

  /** 底部 5 个同步主 Tab 使用 flushSync 直出，绕开 startTransition 延迟，点击当帧立即切换 */
  const handleTabClick = (to: string, kind: 'light' | 'medium') => (e: MouseEvent<HTMLAnchorElement>) => {
    haptic(kind);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (pathname === to) {
      if (typeof window !== 'undefined' && window.scrollY > 12) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    navigate(to, { flushSync: true });
  };

  return (
    <nav className={s.nav} aria-label="主导航">
      <div className={s.dock}>
        {items.map((item) =>
          item.to === '/log' ? (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={handleTabClick(item.to, 'medium')}
              className={cx(s.slot, s.centerSlot, hasActive && s.centerOn)}
              aria-label={hasActive ? '记录中 · 进行中' : '攀爬 · 记录一条线路'}
            >
              <span className={s.centerOrb} aria-hidden="true">
                {hasActive ? (
                  <span className={s.liveDot} />
                ) : (
                  <svg viewBox="0 0 24 24" width="24" height="24">
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                  </svg>
                )}
              </span>
              <span className={s.centerLabel}>{hasActive ? '记录中' : '攀爬'}</span>
            </NavLink>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={handleTabClick(item.to, 'light')}
              className={({ isActive }) => {
                const on = isActive || (item.also?.some((p) => pathname.startsWith(p)) ?? false);
                return cx(s.slot, on && s.on);
              }}
            >
              {({ isActive }) => {
                const on = isActive || (item.also?.some((p) => pathname.startsWith(p)) ?? false);
                return (
                  <>
                    <span className={s.pill} aria-hidden="true">
                      <span className={s.icon}>{item.icon(on)}</span>
                    </span>
                    <span className={s.label}>{item.label}</span>
                  </>
                );
              }}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}
