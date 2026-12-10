import type { ReactNode } from 'react';
import { cx } from './cx';
import Scribble, { type ScribbleKind } from './Scribble';

export type StatTone = 'paper' | 'neon' | 'orange' | 'blue' | 'black';

export interface NumberStatProps {
  value: ReactNode;
  label: string;
  suffix?: string;
  tone?: StatTone;
  size?: 'md' | 'lg' | 'xl';
  scribble?: Extract<ScribbleKind, 'circle' | 'underline' | 'star'> | 'none';
  className?: string;
}

export default function NumberStat({
  value, label, suffix, tone = 'paper', size = 'lg', scribble = 'none', className,
}: NumberStatProps) {
  return (
    <div className={cx('si-ns', className)}>
      <div className="si-ns-wrap">
        <span className="si-ns-num" data-size={size} data-tone={tone}>{value}</span>
        {suffix && <span className="si-ns-suf">{suffix}</span>}
        {scribble !== 'none' && <Scribble kind={scribble} color="var(--flash)" weight={6} />}
      </div>
      <span className="si-ns-lbl">{label}</span>
    </div>
  );
}
