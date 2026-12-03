import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Chip.module.css';

export type ChipTone = 'neon' | 'orange' | 'blue' | 'paper';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  children: ReactNode;
  selected?: boolean;
  /** 选中时的撞色 */
  tone?: ChipTone;
  size?: 'sm' | 'md';
}

/** 难度 / 标签选择。未选中:纸白底黑字;选中:撞色反转 + 阴影收缩。 */
export default function Chip({ children, selected, tone = 'neon', size = 'md', className, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(s.chip, s[size], selected && s.on, selected && s[tone], className)}
      {...rest}
    >
      {children}
    </button>
  );
}
