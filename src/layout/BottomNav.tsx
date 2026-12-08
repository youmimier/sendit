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
  /** 这些路径下也算「当前页」(如数据页的子页:徽章、分析报告) */
  also?: string[];
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'square', strokeLinejoin: 'miter' } as const;

const HomeIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M3 11.5 12 3.5l9 8V21h-6v-6.5H9V21H3Z" {...stroke} />
  </svg>
);

const HistoryIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" {...stroke} />
    <path d="M12 7v5.5l4 2.5" {...stroke} />
  </svg>
);

const StatsIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M4 20V13M10 20V5M16 20v-9M22 20H2" {...stroke} />
  </svg>
);

const MeIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle cx="12" cy="8" r="4" {...stroke} />
    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" {...stroke} />
  </svg>
);

const items: Item[] = [
  { to: '/', label: '首页', icon: HomeIcon, end: true },
  { to: '/history', label: '历史', icon: HistoryIcon, also: ['/calendar', '/session/'] },
  { to: '/log', label: '记录', icon: null },
  { to: '/stats', label: '数据', icon: StatsIcon, also: ['/report/'] },
  { to: '/me', label: '我的', icon: MeIcon, also: ['/badges', '/videos', '/insights', '/settings'] },
];

/** 底部导航:5 项,中间「＋」凸起大按钮;进行中时变橙并显示「记录中」。 */
export default function BottomNav() {
  const { pathname } = useLocation();
  // 状态来自数据(activeSessionId + 未结束),不是当前路由
  const hasActive = useStore((st) => {
    const id = st.activeSessionId;
    return Boolean(id) && st.sessions.some((x) => x.id === id && !x.endedAt);
  });

  return (
    <nav className={s.nav} aria-label="主导航">
      <div className={s.inner}>
        {items.map((item) =>
          item.to === '/log' ? (
            <NavLink
              key={item.to}
              to={item.to}
              className={cx(s.slot, s.centerSlot, hasActive && s.centerOn)}
              aria-label={hasActive ? '继续记录 · 进行中' : '记录一条线路'}
            >
              <span className={s.centerBtn} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30">
                  <path d="M12 4.5v15M4.5 12h15" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
                </svg>
              </span>
              <span className={s.centerLabel}>{hasActive ? '记录中' : '记录'}</span>
            </NavLink>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx(s.slot, (isActive || (item.also?.some((p) => pathname.startsWith(p)) ?? false)) && s.on)}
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
