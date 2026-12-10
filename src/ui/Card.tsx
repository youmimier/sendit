import type { HTMLAttributes, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { cx } from './cx';

export type CardVariant = 'base' | 'raised' | 'paper' | 'banana' | 'glass' | 'accent' | 'dark';
export type CardTone = 'dark' | 'paper' | 'neon' | 'orange' | 'blue' | 'ink';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  /** 兼容旧调用，映射到新 variant */
  tone?: CardTone;
  pad?: 'none' | 'sm' | 'md' | 'lg';
  clickable?: boolean;
  children?: ReactNode;
}

function resolveVariant(variant?: CardVariant, tone?: CardTone): CardVariant {
  if (variant) return variant;
  if (tone === 'paper') return 'paper';
  if (tone === 'neon' || tone === 'orange') return 'banana';
  if (tone === 'dark' || tone === 'ink') return 'dark';
  return 'raised';
}

export default function Card({
  variant,
  tone,
  pad = 'md',
  clickable,
  className,
  onClick,
  onKeyDown,
  children,
  ...rest
}: CardProps) {
  const v = resolveVariant(variant, tone);
  const isClickable = Boolean(clickable || onClick);
  return (
    <div
      className={cx('si-card', className)}
      data-v={v}
      data-pad={pad}
      data-click={isClickable ? 'true' : undefined}
      onClick={onClick}
      role={isClickable ? (rest.role ?? 'button') : rest.role}
      tabIndex={isClickable ? (rest.tabIndex ?? 0) : rest.tabIndex}
      onKeyDown={
        isClickable
          ? (e) => {
              onKeyDown?.(e);
              if (e.defaultPrevented) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.(e as unknown as ReactMouseEvent<HTMLDivElement>);
              }
            }
          : onKeyDown
      }
      {...rest}
    >
      {children}
    </div>
  );
}
