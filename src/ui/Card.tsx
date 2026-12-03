import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import Tape from './Tape';
import s from './Card.module.css';

export type CardTone = 'paper' | 'black' | 'neon' | 'orange' | 'blue';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: CardTone;
  /** 加一条胶带;传位置或 true(默认左上) */
  tape?: boolean | 'tl' | 'tr' | 'bl' | 'br';
  /** 轻微旋转,贴纸感 */
  rotate?: number;
  pad?: 'none' | 'sm' | 'md';
  /** 有 onClick 时整卡可点(键盘可聚焦) */
  onClick?: () => void;
}

const tapePos = {
  tl: { top: -12, left: 18, angle: -7 },
  tr: { top: -12, right: 14, angle: 8 },
  bl: { bottom: -12, left: 18, angle: 6 },
  br: { bottom: -12, right: 14, angle: -8 },
} as const;

/** 硬描边纸片卡。纸白或黑,不用圆角渐变,不做 SaaS 卡片。 */
export default function Card({
  children, tone = 'paper', tape, rotate = 0, pad = 'md', className, style, onClick, ...rest
}: CardProps) {
  const tapeAt = tape === true ? 'tl' : tape;
  const clickable = typeof onClick === 'function';
  const vars = { '--card-rot': `${rotate}deg`, ...style } as CSSProperties;
  return (
    <div
      className={cx(s.card, s[tone], s[`pad-${pad}`], clickable && s.clickable, className)}
      style={vars}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      {...rest}
    >
      {tapeAt && <Tape angle={tapePos[tapeAt].angle} width={86} style={tapePos[tapeAt]} />}
      {children}
    </div>
  );
}
