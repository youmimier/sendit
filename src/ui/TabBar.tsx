import { Link } from 'react-router-dom';
import { cx } from './cx';
import s from './TabBar.module.css';

export interface TabItem {
  to: string;
  label: string;
}

export interface TabBarProps {
  items: TabItem[];
  /** 当前高亮的路径 */
  active: string;
  label: string;
  className?: string;
}

/** 页面内的分段切换:用于把二级页面(日历等)挂在所属页下面,保持同一套导航观感。 */
export default function TabBar({ items, active, label, className }: TabBarProps) {
  return (
    <nav className={cx(s.bar, className)} aria-label={label}>
      {items.map((it) => {
        const on = it.to === active;
        return (
          <Link
            key={it.to}
            to={it.to}
            className={cx(s.item, on && s.on)}
            aria-current={on ? 'page' : undefined}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
