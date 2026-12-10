import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import Tape from './Tape';

export type CardVariant = 'raised' | 'paper';
export type CardTone = 'paper' | 'black' | 'neon' | 'orange' | 'blue';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: CardVariant;
  tone?: CardTone;
  tape?: boolean | 'tl' | 'tr' | 'bl' | 'br';
  rotate?: number;
  pad?: 'none' | 'sm' | 'md';
  onClick?: () => void;
}

const tapePos = {
  tl: { top: -12, left: 18, angle: -7 },
  tr: { top: -12, right: 14, angle: 8 },
  bl: { bottom: -12, left: 18, angle: 6 },
  br: { bottom: -12, right: 14, angle: -8 },
} as const;

export default function Card({
  children, variant, tone = 'paper', tape, rotate = 0, pad = 'md', className, style, onClick, onKeyDown, ...rest
}: CardProps) {
  const tapeAt = tape === true ? 'tl' : tape;
  const clickable = typeof onClick === 'function';
  const vars = rotate ? ({ '--card-rot': `${rotate}deg`, ...style } as CSSProperties) : style;
  return (
    <div
      className={cx('si-card', className)}
      data-v={variant}
      data-legacy={variant ? undefined : 'true'}
      data-tone={variant ? undefined : tone}
      data-pad={pad}
      data-click={clickable ? 'true' : undefined}
      style={vars}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              onKeyDown?.(e);
              if (e.defaultPrevented) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : onKeyDown
      }
      {...rest}
    >
      {tapeAt && <Tape angle={tapePos[tapeAt].angle} width={86} style={tapePos[tapeAt]} />}
      {children}
    </div>
  );
}
