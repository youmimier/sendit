import { cx } from './cx';
import s from './Stepper.module.css';

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  /** 数字后的单位,如「次」 */
  unit?: string;
  disabled?: boolean;
  className?: string;
}

/** 尝试次数步进器:两个大按钮 + 超大数字,单手可达。 */
export default function Stepper({
  value, onChange, min = 1, max = 99, step = 1, label = '尝试次数', unit, disabled, className,
}: StepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className={cx(s.wrap, className)}>
      {label && <span className={s.label}>{label}</span>}
      <div className={s.row}>
        <button
          type="button"
          className={s.btn}
          aria-label="减少"
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - step))}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M5 12h14" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
          </svg>
        </button>
        <div className={s.value} aria-live="polite">
          <span className={s.num}>{value}</span>
          {unit && <span className={s.unit}>{unit}</span>}
        </div>
        <button
          type="button"
          className={s.btn}
          aria-label="增加"
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + step))}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
          </svg>
        </button>
      </div>
    </div>
  );
}
