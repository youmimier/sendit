import { cx } from './cx';
import s from './HoldIcon.module.css';

export type HoldShape = 'round' | 'hive' | 'jug' | 'sloper' | 'crimp' | 'pinch';

export const HOLD_SHAPES: HoldShape[] = ['round', 'hive', 'jug', 'sloper', 'crimp', 'pinch'];

export interface HoldIconProps {
  shape?: HoldShape;
  /** 任意 CSS 颜色,默认荧光绿 */
  color?: string;
  size?: number;
  className?: string;
  /** 关闭黑色描边(做背景散点时用) */
  flat?: boolean;
  title?: string;
}

const SHAPES: Record<HoldShape, string> = {
  round: 'M52 11c21-1 36 14 37 36 1 22-13 40-36 41C30 89 13 75 12 52 11 30 27 12 52 11Z',
  hive: 'M50 8 84 27v40L50 88 16 67V27Z',
  jug: 'M15 31c0-9 13-14 36-14s35 5 35 14l-6 33c-2 13-14 21-29 21s-28-8-30-21Z',
  sloper: 'M12 76c0-33 17-53 39-53s38 20 38 53c0 4-4 7-9 7H21c-5 0-9-3-9-7Z',
  crimp: 'M11 44c26-6 52-6 78 0l-2 13c-25 5-49 5-74 0Z',
  pinch: 'M37 9c8-5 18-5 26 0l-4 41c-1 8-5 12-9 12s-8-4-9-12Z',
};

// 每块岩点的高光走势,贴合各自形状;没有就不画。
const HIGHLIGHTS: Partial<Record<HoldShape, string>> = {
  round: 'M34 30c5-6 13-10 21-10',
  hive: 'M40 22c5-3 11-3 15 0',
  jug: 'M32 27c7-4 18-5 26-3',
  sloper: 'M30 46c7-11 19-15 30-11',
  crimp: 'M24 45c16-2 34-1 46 2',
  pinch: 'M41 17c3-2 7-3 11-2',
};

/** 岩点图形:6 种抱石 hold 形状,可作为图标、散点、空状态插画。 */
export default function HoldIcon({ shape = 'round', color = 'var(--accent)', size = 40, flat, className, title }: HoldIconProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cx(s.hold, className)}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path
        d={SHAPES[shape]}
        fill={color}
        stroke={flat ? 'none' : 'var(--line-ink)'}
        strokeWidth={6}
        strokeLinejoin="round"
      />
      {!flat && HIGHLIGHTS[shape] && (
        <path d={HIGHLIGHTS[shape]} fill="none" stroke="var(--surface-white)" strokeOpacity={0.4} strokeWidth={5} strokeLinecap="round" />
      )}
    </svg>
  );
}
