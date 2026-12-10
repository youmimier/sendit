import { Link } from 'react-router-dom';
import { cx } from './cx';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
}

export interface SegmentedLinkItem {
  to: string;
  label: string;
  hint?: string;
}

export interface SegmentedValueProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

export interface SegmentedLinkProps {
  items: SegmentedLinkItem[];
  active?: string;
  label: string;
  className?: string;
}

export type SegmentedControlProps<T extends string = string> = SegmentedValueProps<T> | SegmentedLinkProps;

/** V5 分段控件：统一 TabBar 与 SubNav，同时支持受控值切换与路由切换。 */
export default function SegmentedControl<T extends string = string>(props: SegmentedControlProps<T>) {
  if ('items' in props) {
    const { items, active, label, className } = props;
    return (
      <nav className={cx('si-seg', className)} aria-label={label}>
        {items.map((it) => {
          const on = active !== undefined && it.to === active;
          return (
            <Link key={it.to} to={it.to} className="si-seg-item" data-on={on ? 'true' : undefined} aria-current={on ? 'page' : undefined}>
              <span className="si-seg-txt">{it.label}</span>
              {it.hint && <span className="si-seg-hint">{it.hint}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }
  const { options, value, onChange, label, className } = props;
  return (
    <div className={cx('si-seg', className)} role="tablist" aria-label={label}>
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button key={opt.value} type="button" role="tab" aria-selected={on} className="si-seg-item" data-on={on ? 'true' : undefined} onClick={() => onChange(opt.value)}>
            <span className="si-seg-txt">{opt.label}</span>
            {opt.hint && <span className="si-seg-hint">{opt.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
