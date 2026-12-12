import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import { haptic } from './haptic';

export type ChipTone = 'accent' | 'send' | 'flash' | 'data' | 'paper' | 'neon' | 'orange' | 'blue';
export type ChipSurface = 'dark' | 'paper';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  children: ReactNode;
  selected?: boolean;
  tone?: ChipTone;
  surface?: ChipSurface;
  size?: 'sm' | 'md';
}

export default function Chip({
  children, selected, tone = 'accent', surface = 'paper', size = 'md', className, onClick, ...rest
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx('si-chip', className)}
      data-surface={surface}
      data-size={size}
      data-tone={tone}
      onClick={(e) => {
        haptic('light');
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
