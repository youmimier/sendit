import type { CSSProperties, ReactNode } from 'react';
import { cx } from './cx';
import s from './Marquee.module.css';

export type MarqueeTone = 'neon' | 'orange' | 'blue' | 'paper' | 'black';

export interface MarqueeProps {
  items?: string[];
  children?: ReactNode;
  /** 一圈耗时(秒) */
  speed?: number;
  tone?: MarqueeTone;
  /** 整条倾斜角度 */
  rotate?: number;
  reverse?: boolean;
  className?: string;
}

/** 跑马灯装饰条:撞色底 + 粗体大写,循环滚动。 */
export default function Marquee({ items, children, speed = 18, tone = 'neon', rotate = 0, reverse, className }: MarqueeProps) {
  const content = children ?? (
    <>
      {items?.map((t, i) => (
        <span className={s.item} key={`${t}-${i}`}>
          {t}
          <span className={s.dot} aria-hidden="true">★</span>
        </span>
      ))}
    </>
  );

  return (
    <div
      className={cx(s.wrap, s[tone], rotate !== 0 && s.tilt, className)}
      style={{ '--marquee-dur': `${speed}s`, '--rot': `${rotate}deg` } as CSSProperties}
    >
      <div className={cx(s.track, reverse && s.reverse)}>
        <div className={s.group}>{content}</div>
        <div className={s.group} aria-hidden="true">{content}</div>
      </div>
    </div>
  );
}
