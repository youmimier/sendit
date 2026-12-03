import type { CSSProperties } from 'react';
import { cx } from './cx';
import s from './Scribble.module.css';

export type ScribbleKind = 'circle' | 'underline' | 'arrow' | 'star' | 'burst';

export interface ScribbleProps {
  kind?: ScribbleKind;
  color?: string;
  /** 线宽(基于 viewBox 的相对值) */
  weight?: number;
  className?: string;
  style?: CSSProperties;
}

const paths: Record<ScribbleKind, { viewBox: string; d: string; extra?: string }> = {
  // 手绘感椭圆:起点略错开,收笔出头
  circle: {
    viewBox: '0 0 120 100',
    d: 'M96 16C78 2 42 2 22 18 2 34 4 66 26 82c22 16 62 16 76-2 12-15 8-36-8-48-12-9-30-12-44-8',
  },
  underline: {
    viewBox: '0 0 120 16',
    d: 'M3 9.5c18-5 40-6 58-5.2 16 .7 34 3 56 1.4M7 13.5c20 1 44 .6 62-.6 14-1 28-2.4 44-2.2',
  },
  arrow: {
    viewBox: '0 0 120 90',
    d: 'M8 16c22-8 52-4 68 14 8 9 12 20 10 32M86 62 78 48M86 62l14-6',
  },
  star: {
    viewBox: '0 0 100 100',
    d: 'M50 6 61 38l34 1-27 21 9 33-27-19-27 19 9-33L5 39l34-1Z',
  },
  burst: {
    viewBox: '0 0 100 100',
    d: 'M50 4v16M50 80v16M4 50h16M80 50h16M17 17l11 11M72 72l11 11M83 17 72 28M28 72 17 83',
  },
};

/** 涂鸦:圈、下划线、箭头、星星、爆裂线。绝对定位铺满父容器,父容器需 position:relative。 */
export default function Scribble({ kind = 'circle', color = 'var(--c-orange)', weight = 5, className, style }: ScribbleProps) {
  const p = paths[kind];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={p.viewBox}
      preserveAspectRatio={kind === 'underline' ? 'none' : 'xMidYMid meet'}
      className={cx(s.scribble, s[kind], className)}
      style={{ color, ...style }}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={p.d} />
    </svg>
  );
}
