import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Button from './Button';
import { BigBananaMark } from './BananaArt';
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

/** Apple × 大香蕉空状态：温和雕塑香蕉图标 + 清晰引导 + 饱满主按钮。 */
export default function EmptyState({
  title, description, actionLabel, onAction, actionTo,
  secondaryLabel, onSecondary, secondaryTo, icon, className,
}: EmptyStateProps) {
  return (
    <section className={cx('si-empty', className)}>
      <div className="si-empty-icon" aria-hidden="true">
        {icon ?? <BigBananaMark size={48} floating />}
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
