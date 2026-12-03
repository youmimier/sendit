import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from './cx';
import s from './Tape.module.css';

export type TapeTone = 'paper' | 'neon' | 'orange';

export interface TapeProps extends HTMLAttributes<HTMLSpanElement> {
  /** 斜贴角度 */
  angle?: number;
  /** 长度 px */
  width?: number;
  tone?: TapeTone;
}

/** 胶带装饰:半透明、斜贴。父容器需 position:relative,位置用 style 控制。 */
export default function Tape({ angle = -8, width = 92, tone = 'paper', className, style, ...rest }: TapeProps) {
  const vars = {
    width,
    '--tape-rot': `${angle}deg`,
    ...style,
  } as CSSProperties;
  return <span aria-hidden="true" className={cx(s.tape, s[tone], className)} style={vars} {...rest} />;
}
