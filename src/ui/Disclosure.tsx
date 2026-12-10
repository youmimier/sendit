import { useId, useState, type ReactNode } from 'react';
import { cx } from './cx';

export interface DisclosureProps {
  title: ReactNode;
  summary?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}

/** V5 折叠模块：展开和收起平滑无跳动，默认收起以减少首屏信息密度。 */
export default function Disclosure({
  title, summary, defaultOpen = false, open: controlledOpen, onOpenChange, children, className,
}: DisclosureProps) {
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const isOpen = controlledOpen ?? innerOpen;
  const panelId = useId();
  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };
  return (
    <section className={cx('si-disc', className)} data-open={isOpen ? 'true' : undefined}>
      <button type="button" className="si-disc-btn" aria-expanded={isOpen} aria-controls={panelId} onClick={toggle}>
        <span className="si-disc-title">{title}</span>
        <span className="si-disc-right">
          {summary && <span className="si-disc-sum">{summary}</span>}
          <span className="si-disc-chev" aria-hidden="true">▾</span>
        </span>
      </button>
      <div id={panelId} className="si-disc-panel" aria-hidden={!isOpen}>
        <div className="si-disc-inner">
          <div className="si-disc-body">{children}</div>
        </div>
      </div>
    </section>
  );
}
