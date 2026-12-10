import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import { haptic } from './haptic';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'flash' | 'paper' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ShadowTone = 'none' | 'ink' | 'dark' | 'soft';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  icon?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  shadow?: ShadowTone | string;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  full,
  icon,
  leading,
  trailing,
  shadow: _shadow,
  className,
  children,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const lead = leading ?? icon;
  return (
    <button
      type={type}
      className={cx('si-btn', className)}
      data-v={variant}
      data-size={size}
      data-full={full ? 'true' : undefined}
      onClick={(e) => {
        haptic(variant === 'primary' || variant === 'flash' ? 'medium' : 'light');
        onClick?.(e);
      }}
      {...rest}
    >
      {lead && <span className="si-btn-ico" aria-hidden="true">{lead}</span>}
      <span>{children}</span>
      {trailing && <span className="si-btn-ico" aria-hidden="true">{trailing}</span>}
    </button>
  );
}
