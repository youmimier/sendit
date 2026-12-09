import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useStore } from '@/store';
import { cx } from '@/ui/cx';
import s from './BottomNav.module.css';

interface Item {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  also?: string[];
}

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const HomeIcon = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4.5V15h-4v5.5H5.5A1.5 1.5 0 0 1 4 19Z" {...stroke} />
  </svg>
);

const HistoryIcon = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" {...stroke} />
    <path d="M12 7.5v4.8l3.2 2" {...stroke} />
  </svg>
);

const StatsIcon = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M5 19v-5.5M10.5 19V7M16 19v-9M20 19H4" {...stroke} />
  </svg>
);

const MeIcon = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <circle cx="12" cy="8.5" r="3.6" {...stroke} />
    <path d="M5 20c.4-3.8 3.3-6 7-6s6.6 2.2 7 6" {...stroke} />
  </svg>
);

const items: Item[] = [
  { to: '/', label: '首页', icon: HomeIcon, end: true },
  { to: '/history', label: '历史', icon: HistoryIcon, also: ['/calendar', '/session/'] },
  { to: '/log', label: '记录', icon: null },
  { to: '/stats', label: '数据', icon: StatsIcon, also: ['/report/'] },
  { to: '/me', label: '我的', icon: MeIcon, also: ['/badges', '/videos', '/insights', '/settings'] },
];

export default function BottomNav() {
  const { pathname } = useLocation();
  const hasActive = useStore((st) => {
    const id = st.activeSessionId;
    return Boolean(id) && st.sessions.some((x) => x.id === id && !x.endedAt);
  });

  return (
    <nav className={s.nav} aria-label="主导航">
      <div className={s.dock}>
        {items.map((item) =>
          item.to === '/log' ? (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cx(s.centerSlot, hasActive && s.centerLive, isActive && s.centerCurrent)
              }
              aria-label={hasActive ? '记录中 · 进行中' : '记录一条线路'}
            >
              <span className={s.centerBtn} aria-hidden="true">
                {hasActive ? (
                  <span className={s.livePulse} />
                ) : (
                  <svg viewBox="0 0 24 24" width="22" height="22">
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                  </svg>
                )}
              </span>
              <span className={s.centerLabel}>{hasActive ? '记录中' : '记录'}</span>
            </NavLink>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  s.slot,
                  (isActive || (item.also?.some((p) => pathname.startsWith(p)) ?? false)) && s.on,
                )
              }
            >
              <span className={s.icon} aria-hidden="true">{item.icon}</span>
              <span className={s.label}>{item.label}</span>
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}
