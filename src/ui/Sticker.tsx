import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Sticker.module.css';

export type StickerTone = 'neon' | 'orange' | 'blue' | 'paper' | 'black';

export interface StickerProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  children: ReactNode;
  /** 旋转角度,默认 -6 */
  rotate?: number;
  tone?: StickerTone;
  size?: 'sm' | 'md' | 'lg';
  /** 砸落动效(完攀 / FLASH 反馈用),尊重 prefers-reduced-motion */
  slam?: boolean;
}

/** 贴纸:粗体字 + 白色外轮廓 + 略微旋转。可叠放在卡片/标题上。 */
export default function Sticker({
  children, rotate = -6, tone = 'neon', size = 'md', slam, className, style, ...rest
}: StickerProps) {
  const vars = {
    '--sticker-rot': `${rotate}deg`,
    ...style,
  } as CSSProperties;
  return (
    <span className={cx(s.sticker, s[size], s[tone], slam && s.slam, className)} style={vars} {...rest}>
      {children}
    </span>
  );
}
