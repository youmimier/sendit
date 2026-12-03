import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';
import s from './Button.module.css';

export type ButtonVariant = 'neon' | 'orange' | 'blue' | 'black' | 'ghost';
export type ButtonSize = 'lg' | 'md';
export type ShadowTone = 'black' | 'neon' | 'orange' | 'blue' | 'paper' | 'none';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 宽度撑满父容器 */
  full?: boolean;
  /** 硬阴影颜色。默认 black;放在黑底上时用 brand 色才能看见 */
  shadow?: ShadowTone;
  leading?: ReactNode;
  trailing?: ReactNode;
}

const shadowVar: Record<ShadowTone, string> = {
  black: 'var(--c-black)',
  neon: 'var(--c-neon)',
  orange: 'var(--c-orange)',
  blue: 'var(--c-blue)',
  paper: 'var(--c-paper)',
  none: 'transparent',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'neon', size = 'md', full, shadow = 'black', leading, trailing, className, children, type = 'button', style, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(s.btn, s[size], s[variant], full && s.full, shadow === 'none' && s.noShadow, className)}
      style={{ ['--btn-sh' as string]: shadowVar[shadow], ...style }}
      {...rest}
    >
      {leading && <span className={s.icon} aria-hidden="true">{leading}</span>}
      <span className={s.label}>{children}</span>
      {trailing && <span className={s.icon} aria-hidden="true">{trailing}</span>}
    </button>
  );
});

export default Button;
