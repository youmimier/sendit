import type { ReactNode } from 'react';
import { cx } from './cx';

export interface PageHeaderProps {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** V5 页面顶栏：可选 kicker + 标题 + 一行副标题 + 右侧图标按钮。 */
export default function PageHeader({ kicker, title, subtitle, leading, action, className }: PageHeaderProps) {
  return (
    <header className={cx('si-ph', className)}>
      <div className="si-ph-row">
        {leading && <div className="si-ph-slot">{leading}</div>}
        <div className="si-ph-text">
          {kicker && <div className="si-ph-kicker">{kicker}</div>}
          <h1 className="si-ph-title">{title}</h1>
        </div>
        {action && <div className="si-ph-slot">{action}</div>}
      </div>
      {subtitle && <p className="si-ph-sub">{subtitle}</p>}
    </header>
  );
}
