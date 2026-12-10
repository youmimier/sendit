import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Button from './Button';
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

/** V5 空状态：标题 + 一句话 + 一个主按钮 + 可选文字链。 */
export default function EmptyState({
  title, description, actionLabel, onAction, actionTo,
  secondaryLabel, onSecondary, secondaryTo, icon, className,
}: EmptyStateProps) {
  return (
    <section className={cx('si-empty', className)}>
      {icon && <div className="si-empty-icon" aria-hidden="true">{icon}</div>}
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
