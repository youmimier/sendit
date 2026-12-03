import type { ReactNode } from 'react';
import { cx } from './cx';
import Scribble, { type ScribbleKind } from './Scribble';
import s from './NumberStat.module.css';

export type StatTone = 'paper' | 'neon' | 'orange' | 'blue' | 'black';

export interface NumberStatProps {
  value: ReactNode;
  label: string;
  /** 单位 / 后缀,跟在数字后小字显示 */
  suffix?: string;
  tone?: StatTone;
  size?: 'md' | 'lg' | 'xl';
  /** 涂鸦强调 */
  scribble?: Extract<ScribbleKind, 'circle' | 'underline' | 'star'> | 'none';
  className?: string;
}

/** 超大展示数字 + 小标签。Anton 字体,可带荧光笔涂鸦圈注。 */
export default function NumberStat({
  value, label, suffix, tone = 'paper', size = 'lg', scribble = 'none', className,
}: NumberStatProps) {
  return (
    <div className={cx(s.stat, className)}>
      <div className={s.numWrap}>
        <span className={cx(s.num, s[size], s[tone])}>{value}</span>
        {suffix && <span className={s.suffix}>{suffix}</span>}
        {scribble !== 'none' && (
          <Scribble kind={scribble} color="var(--c-orange)" weight={6} />
        )}
      </div>
      <span className={s.label}>{label}</span>
    </div>
  );
}
