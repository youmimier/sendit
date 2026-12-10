import { useId, type CSSProperties } from 'react';
import styles from './RatingTrend.module.css';

export interface RatingPoint {
  weekStart: string;
  rating: number | null;
}

export interface RatingTrendProps {
  data: RatingPoint[];
  height?: number;
  lineColor?: string;
}

const W = 320;

/**
 * 评分趋势小折线。空周断线（不插值），避免把「没去爬」读成「水平变化」。
 */
export default function RatingTrend({
  data,
  height = 76,
  lineColor = 'var(--banana-ink)',
}: RatingTrendProps) {
  const uid = useId().replace(/:/g, '');
  const valid = data.filter((p) => p.rating !== null) as { weekStart: string; rating: number }[];
  if (valid.length === 0) {
    return (
      <svg
        viewBox={`0 0 ${W} ${height}`}
        width="100%"
        role="img"
        aria-label="暂无评分趋势"
        className={styles.root}
      >
        <line
          x1={8}
          x2={W - 8}
          y1={height / 2}
          y2={height / 2}
          stroke="var(--line-paper-subtle)"
          strokeWidth={1.5}
          strokeDasharray="4 5"
        />
        <text x={W / 2} y={height / 2 - 8} textAnchor="middle" className={styles.emptyText}>
          再记几次，这里会长出一条趋势线
        </text>
      </svg>
    );
  }

  const padX = 12;
  const padTop = 12;
  const padBottom = 10;
  const plotH = height - padTop - padBottom;
  const baseY = height - padBottom;
  const ratings = valid.map((p) => p.rating);
  const lo = Math.min(...ratings);
  const hi = Math.max(...ratings);
  const span = Math.max(40, hi - lo);
  const minY = lo - span * 0.15;
  const maxY = hi + span * 0.15;

  const slot = data.length > 1 ? (W - padX * 2) / (data.length - 1) : 0;
  const x = (i: number) => (data.length === 1 ? W / 2 : padX + slot * i);
  const y = (r: number) => padTop + (1 - (r - minY) / (maxY - minY)) * plotH;

  const segments: { i: number; rating: number }[][] = [];
  let run: { i: number; rating: number }[] = [];
  data.forEach((p, i) => {
    if (p.rating === null) {
      if (run.length > 0) segments.push(run);
      run = [];
    } else {
      run.push({ i, rating: p.rating });
    }
  });
  if (run.length > 0) segments.push(run);

  const last = valid[valid.length - 1];
  const lastIndex = data.findIndex((p) => p === last);
  const areaGrad = `rt-area-${uid}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label={`评分趋势：近 ${data.length} 周，最新 ${last.rating}`}
      className={styles.root}
    >
      <defs>
        <linearGradient id={areaGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B1917" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#1B1917" stopOpacity="0" />
        </linearGradient>
      </defs>

      <line
        x1={padX}
        x2={W - padX}
        y1={baseY}
        y2={baseY}
        stroke="var(--line-paper-subtle)"
        strokeWidth={1}
      />

      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`a${si}`}
            className={styles.area}
            d={`M${x(seg[0].i).toFixed(2)},${baseY} L${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.rating).toFixed(2)}`).join(' L')} L${x(seg[seg.length - 1].i).toFixed(2)},${baseY} Z`}
            fill={`url(#${areaGrad})`}
          />
        ) : null,
      )}

      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`s${si}`}
            className={styles.line}
            d={`M${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.rating).toFixed(2)}`).join('L')}`}
            pathLength={1}
            fill="none"
            stroke={lineColor}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null,
      )}

      {valid.map((p, vi) => {
        const i = data.findIndex((d) => d.weekStart === p.weekStart);
        const isLast = i === lastIndex;
        return (
          <circle
            key={p.weekStart}
            className={styles.dot}
            style={{ '--i': vi } as CSSProperties}
            cx={x(i)}
            cy={y(p.rating)}
            r={isLast ? 5 : 3.2}
            fill={isLast ? '#FFFFFF' : 'var(--banana)'}
            stroke={lineColor}
            strokeWidth={isLast ? 2.6 : 2}
          />
        );
      })}
    </svg>
  );
}
