import { cx } from './cx';
import { haptic } from './haptic';

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  unit?: string;
  disabled?: boolean;
  className?: string;
}

export default function Stepper({
  value, onChange, min = 1, max = 99, step = 1, label = '尝试次数', unit, disabled, className,
}: StepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className={cx('si-stp', className)}>
      {label && <span className="si-stp-lbl">{label}</span>}
      <div className="si-stp-row">
        <button
          type="button"
          className="si-stp-btn"
          aria-label="减少"
          disabled={disabled || value <= min}
          onClick={() => {
            haptic('tick');
            onChange(clamp(value - step));
          }}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <div className="si-stp-val" aria-live="polite">
          <span className="si-stp-num">{value}</span>
          {unit && <span className="si-stp-unit">{unit}</span>}
        </div>
        <button
          type="button"
          className="si-stp-btn"
          aria-label="增加"
          disabled={disabled || value >= max}
          onClick={() => {
            haptic('tick');
            onChange(clamp(value + step));
          }}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
