import { Link } from 'react-router-dom';
import s from './SubNav.module.css';

export interface SubNavItem {
  to: string;
  label: string;
  /** 右侧小字,如「3/14」 */
  hint?: string;
}

/** 页面顶部的二级入口条:用于把不上底部导航的页面挂到所属页下面。 */
export default function SubNav({ items, label }: { items: SubNavItem[]; label: string }) {
  return (
    <nav className={s.bar} aria-label={label}>
      {items.map((it) => (
        <Link key={it.to} to={it.to} className={s.item}>
          <span className={s.text}>{it.label}</span>
          {it.hint && <span className={s.hint}>{it.hint}</span>}
          <span className={s.arrow} aria-hidden="true">→</span>
        </Link>
      ))}
    </nav>
  );
}
