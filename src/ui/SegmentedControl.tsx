import { Link } from 'react-router-dom';
import { cx } from './cx';
import { haptic } from './haptic';

export interface SegmentedLinkItem {
  to: string;
  label: string;
  hint?: string;
}
export type SegmentNavItem = SegmentedLinkItem;

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
}
export type SegmentOption<T extends string = string> = SegmentedOption<T>;

export interface SegmentedLinkProps {
  items: SegmentedLinkItem[];
  active?: string;
  label: string;
  className?: string;
}

export interface SegmentedValueProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

export type SegmentedControlProps<T extends string = string> =
  | SegmentedLinkProps
  | SegmentedValueProps<T>;

/** Apple 风格滑动胶囊分段控制器：切换时白色滑块带弹簧物理平滑跟随。 */
export default function SegmentedControl<T extends string = string>(props: SegmentedControlProps<T>) {
  if ('items' in props) {
    const { items, active, label, className } = props;
    const count = Math.max(1, items.length);
    const activeIdx = Math.max(0, items.findIndex((it) => active !== undefined && it.to === active));
    return (
      <nav className={cx('si-seg', className)} aria-label={label}>
        <span
          className="si-seg-thumb"
          aria-hidden="true"
          style={{
            width: `calc((100% - 8px) / ${count})`,
            transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
          }}
        />
        {items.map((it) => {
          const on = active !== undefined && it.to === active;
          return (
            <Link
              key={it.to}
              to={it.to}
              className="si-seg-item"
              data-on={on ? 'true' : undefined}
              aria-current={on ? 'page' : undefined}
              onClick={() => haptic('light')}
            >
              <span className="si-seg-txt">{it.label}</span>
              {it.hint && <span className="si-seg-hint">{it.hint}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }

  const { options, value, onChange, label, className } = props;
  const count = Math.max(1, options.length);
  const activeIdx = Math.max(0, options.findIndex((o) => o.value === value));

  return (
    <div className={cx('si-seg', className)} role="tablist" aria-label={label}>
      <span
        className="si-seg-thumb"
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
        }}
      />
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={on}
            className="si-seg-item"
            data-on={on ? 'true' : undefined}
            onClick={() => {
              haptic('light');
              onChange(opt.value);
            }}
          >
            <span className="si-seg-txt">{opt.label}</span>
            {opt.hint && <span className="si-seg-hint">{opt.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
