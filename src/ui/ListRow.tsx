import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx } from './cx';
import { haptic } from './haptic';

export interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  value?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  to?: string;
  onClick?: () => void;
  surface?: 'card' | 'plain';
  disabled?: boolean;
  className?: string;
}

/** V5 列表行：≥56px 触控高度，左标题/副标题，右侧值或箭头。 */
export default function ListRow({
  title, subtitle, leading, value, trailing, chevron, to, onClick,
  surface = 'card', disabled, className,
}: ListRowProps) {
  const interactive = Boolean(to || onClick) && !disabled;
  const showChevron = chevron ?? interactive;
  const content = (
    <>
      {leading && <span className="si-row-lead">{leading}</span>}
      <span className="si-row-body">
        <span className="si-row-title">{title}</span>
        {subtitle && <span className="si-row-sub">{subtitle}</span>}
      </span>
      {(value !== undefined || trailing || showChevron) && (
        <span className="si-row-right">
          {value !== undefined && <span className="si-row-val">{value}</span>}
          {trailing}
          {showChevron && <span className="si-row-chev" aria-hidden="true">›</span>}
        </span>
      )}
    </>
  );
  const attrs = {
    className: cx('si-row', className),
    'data-surface': surface,
    'data-interactive': interactive ? 'true' : undefined,
    'data-disabled': disabled ? 'true' : undefined,
    'aria-disabled': disabled || undefined,
  };
  if (to && !disabled) return <Link to={to} onClick={() => haptic('light')} {...attrs}>{content}</Link>;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => {
          haptic('light');
          onClick();
        }}
        disabled={disabled}
        {...attrs}
      >
        {content}
      </button>
    );
  }
  return <div {...attrs}>{content}</div>;
}
