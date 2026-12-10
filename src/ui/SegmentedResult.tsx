import type { ClimbResult } from '@/types';
import { cx } from './cx';
import { haptic } from './haptic';

export interface SegmentedResultProps {
  value: ClimbResult | null;
  onChange: (value: ClimbResult) => void;
  disabled?: boolean;
  className?: string;
}

const OPTIONS: { value: ClimbResult; cn: string; en: string; icon: JSX.Element }[] = [
  {
    value: 'send',
    cn: '完攀',
    en: 'SEND',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M5 13.2 9.8 18 19 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    value: 'flash',
    cn: 'FLASH',
    en: '一把过',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M13.2 2.5 5.5 13.5h5.2l-1 8 8.8-11.8h-5.3l1-7.2Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    value: 'project',
    cn: '未完成',
    en: 'PROJECT',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="3.5 3.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function SegmentedResult({ value, onChange, disabled, className }: SegmentedResultProps) {
  return (
    <div className={cx('si-res', className)} role="group" aria-label="结果">
      {OPTIONS.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            className="si-res-opt"
            data-k={o.value}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => {
              haptic('light');
              onChange(o.value);
            }}
          >
            <span className="si-res-ico">{o.icon}</span>
            <span className="si-res-cn">{o.cn}</span>
            <span className="si-res-en">{o.en}</span>
          </button>
        );
      })}
    </div>
  );
}
