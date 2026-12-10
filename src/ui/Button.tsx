import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'neon'
  | 'orange'
  | 'blue'
  | 'black';
export type ButtonSize = 'lg' | 'md';
export type ShadowTone = 'black' | 'neon' | 'orange' | 'blue' | 'paper' | 'none';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  shadow?: ShadowTone;
  leading?: ReactNode;
  trailing?: ReactNode;
}

const shadowVar: Record<ShadowTone, string> = {
  black: 'var(--shadow-ink)',
  neon: 'var(--accent)',
  orange: 'var(--flash)',
  blue: 'var(--data)',
  paper: 'var(--surface-paper)',
  none: 'transparent',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', full, shadow, leading, trailing, className, children, type = 'button', style, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('si-btn', className)}
      data-v={variant}
      data-size={size}
      data-full={full ? 'true' : undefined}
      data-sh={shadow ? (shadow === 'none' ? 'none' : 'custom') : undefined}
      style={shadow ? { ['--btn-sh' as string]: shadowVar[shadow], ...style } : style}
      {...rest}
    >
      {leading && <span className="si-btn-ico" aria-hidden="true">{leading}</span>}
      <span className="si-btn-lbl">{children}</span>
      {trailing && <span className="si-btn-ico" aria-hidden="true">{trailing}</span>}
    </button>
  );
});

export default Button;
