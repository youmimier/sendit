import type { CSSProperties } from 'react';
import { cx } from './cx';
import s from './TornEdge.module.css';

export interface TornEdgeProps {
  /** top = 撕口朝上(放在区块上方);bottom = 撕口朝下(放在区块下方) */
  edge?: 'top' | 'bottom';
  /** 填充色,与相邻区块底色一致 */
  color?: string;
  /** 高度 px */
  height?: number;
  className?: string;
}

/* 一条确定性的不规则撕纸边(0–100,纵向 0–12),避免每次渲染抖动。 */
const TEAR = [
  0, 3.2, 1.4, 4.6, 2.1, 5.4, 2.8, 4.1, 1.2, 5.9, 3.6, 2.2, 5.1, 3.0,
  6.2, 2.6, 4.4, 1.6, 5.6, 3.4, 2.0, 5.8, 3.8, 1.8, 4.9, 2.4, 5.2, 3.1,
];

function tearPath(edge: 'top' | 'bottom'): string {
  const step = 100 / (TEAR.length - 1);
  const pts = TEAR.map((y, i) => `${(i * step).toFixed(2)},${y.toFixed(2)}`);
  if (edge === 'top') {
    // 填充在撕口下方
    return `M0,12 L${pts.join(' L')} L100,12 Z`;
  }
  // 填充在撕口上方
  return `M0,0 L100,0 L${[...pts].reverse().join(' L')} Z`;
}

/** 撕纸分隔:SVG 锯齿 / 不规则边,把两个撞色块切开。 */
export default function TornEdge({ edge = 'top', color = 'var(--surface-paper)', height = 14, className }: TornEdgeProps) {
  return (
    <div
      aria-hidden="true"
      className={cx(s.wrap, className)}
      style={{ height, color } as CSSProperties}
    >
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" className={s.svg} focusable="false">
        <path d={tearPath(edge)} fill="currentColor" />
      </svg>
    </div>
  );
}
