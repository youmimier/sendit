// 占位外壳 —— W1 替换为带 BottomNav 的正式版本,保持默认导出名 AppShell 与 <Outlet/> 用法。
import { NavLink, Outlet } from 'react-router-dom';

const items = [
  ['/', '首页'], ['/history', '历史'], ['/log', '＋记录'], ['/stats', '数据'], ['/badges', '徽章'],
] as const;

export default function AppShell() {
  return (
    <div style={{ minHeight: '100%', paddingBottom: 'calc(var(--nav-h) + var(--safe-b))' }}>
      <Outlet />
      <nav style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, height: 'calc(var(--nav-h) + var(--safe-b))',
        paddingBottom: 'var(--safe-b)', display: 'flex', background: 'var(--c-ink)', borderTop: 'var(--bd-light)',
      }}>
        {items.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} style={({ isActive }) => ({
            flex: 1, display: 'grid', placeItems: 'center', fontFamily: 'var(--f-mono)', fontSize: 12,
            color: isActive ? 'var(--c-neon)' : 'var(--c-paper)',
          })}>{label}</NavLink>
        ))}
      </nav>
    </div>
  );
}
