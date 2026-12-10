import type { HTMLAttributes, ReactNode } from 'react';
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
  children,
  ...rest
}: CardProps) {
  const v = resolveVariant(variant, tone);
  return (
    <div
      className={cx('si-card', className)}
      data-v={v}
      data-pad={pad}
      data-click={clickable || Boolean(rest.onClick) ? 'true' : undefined}
      {...rest}
    >
      {children}
    </div>
  );
}
