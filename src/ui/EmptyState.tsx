import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Button from './Button';
import { BabyBanana } from './BananaMascots';
import { cx } from './cx';

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTo?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
  secondaryTo?: string;
  icon?: ReactNode;
  className?: string;
}

/** 香蕉攀岩空状态：小香蕉攀岩插画 + 轻松引导文案 + 饱满主按钮。 */
export default function EmptyState({
  title, description, actionLabel, onAction, actionTo,
  secondaryLabel, onSecondary, secondaryTo, icon, className,
}: EmptyStateProps) {
  return (
    <section className={cx('si-empty', className)}>
      <div className="si-empty-icon" aria-hidden="true">
        {icon ?? <BabyBanana size={108} floating />}
      </div>
      <h2 className="si-empty-title">{title}</h2>
      <p className="si-empty-desc">{description}</p>
      {actionLabel && (
        <div className="si-empty-act">
          {actionTo ? (
            <Link to={actionTo} className="si-empty-link">{actionLabel}</Link>
          ) : (
            <Button variant="primary" size="lg" full onClick={onAction}>{actionLabel}</Button>
          )}
        </div>
      )}
      {secondaryLabel && (
        secondaryTo ? (
          <Link to={secondaryTo} className="si-empty-sec">{secondaryLabel}</Link>
        ) : (
          <button type="button" className="si-empty-sec" onClick={onSecondary}>{secondaryLabel}</button>
        )
      )}
    </section>
  );
}
