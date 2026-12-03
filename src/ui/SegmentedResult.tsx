import type { ClimbResult } from '@/types';
import { cx } from './cx';
import s from './SegmentedResult.module.css';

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
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M4 13.5 9.5 19 20 6" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="square" />
      </svg>
    ),
  },
  {
    value: 'flash',
    cn: 'FLASH',
    en: '一把过',
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M13 2 5 14h5l-1 8 8-12h-5l1-8Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    value: 'project',
    cn: '未完成',
    en: 'PROJECT',
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="4 4" />
      </svg>
    ),
  },
];

/** 三选一大按钮:完攀 / FLASH / 未完成。记录流(W2)主输入控件。 */
export default function SegmentedResult({ value, onChange, disabled, className }: SegmentedResultProps) {
  return (
    <div className={cx(s.group, className)} role="group" aria-label="结果">
      {OPTIONS.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            className={cx(s.opt, s[o.value], on && s.on)}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
          >
            <span className={s.icon}>{o.icon}</span>
            <span className={s.cn}>{o.cn}</span>
            <span className={s.en}>{o.en}</span>
          </button>
        );
      })}
    </div>
  );
}
