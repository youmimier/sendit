import type { ReactNode } from 'react';
import { cx } from './cx';

export interface SectionHeaderProps {
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  onPaper?: boolean;
  className?: string;
}

/** V5 模块标题：标题 + 可选右侧动作。 */
export default function SectionHeader({ title, meta, action, onPaper, className }: SectionHeaderProps) {
  return (
    <div className={cx('si-sh', className)} data-paper={onPaper ? 'true' : undefined}>
      <div className="si-sh-left">
        <h2 className="si-sh-title">{title}</h2>
        {meta && <span className="si-sh-meta">{meta}</span>}
      </div>
      {action && <div className="si-sh-act">{action}</div>}
    </div>
  );
}
