import type { CSSProperties } from 'react';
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
 * 评分趋势小折线。空周断线(不插值),避免把「没去爬」读成「水平变化」。
 * 入场动画:线条描边 + 点依次弹出;prefers-reduced-motion 下直接到位。
 */
export default function RatingTrend({
  data,
  height = 74,
  lineColor = 'var(--c-neon)',
}: RatingTrendProps) {
  const valid = data.filter((p) => p.rating !== null) as { weekStart: string; rating: number }[];

  if (valid.length === 0) {
    return (
      <svg
        viewBox={`0 0 ${W} ${height}`}
        width="100%"
        role="img"
        aria-label="评分趋势:还没有足够的数据"
        className={styles.root}
      >
        <line
          x1={8} x2={W - 8}
          y1={height / 2} y2={height / 2}
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeDasharray="4 6"
        />
        <text
          x={W / 2}
          y={height / 2 - 10}
          textAnchor="middle"
          className={styles.emptyText}
        >
          还没画出第一笔
        </text>
      </svg>
    );
  }

  const padX = 22;
  const padTop = 12;
  const padBottom = 8;
  const plotH = height - padTop - padBottom;
  const max = Math.max(...valid.map((p) => p.rating));
  const min = Math.min(...valid.map((p) => p.rating));
  const span = max - min || Math.max(1, max * 0.2);

  const x = (i: number) => (data.length <= 1 ? W / 2 : padX + ((W - padX * 2) * i) / (data.length - 1));
  const y = (r: number) => padTop + (1 - (r - min) / span) * plotH;

  // 连续有点的周连成一段,空周断开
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

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label={`评分趋势:近 ${data.length} 周,最新 ${last.rating}`}
      className={styles.root}
    >
      <line
        x1={padX} x2={W - padX}
        y1={height - padBottom} y2={height - padBottom}
        stroke="currentColor"
        strokeOpacity={0.25}
        strokeWidth={1.5}
      />

      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`s${si}`}
            className={styles.line}
            d={`M${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.rating).toFixed(2)}`).join('L')}`}
            pathLength={1}
            fill="none"
            stroke={lineColor}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null,
      )}

      {valid.map((p, vi) => {
        const i = data.findIndex((d) => d.weekStart === p.weekStart);
        return (
          <circle
            key={p.weekStart}
            className={styles.dot}
            style={{ '--i': vi } as CSSProperties}
            cx={x(i)}
            cy={y(p.rating)}
            r={i === lastIndex ? 5 : 3}
            fill={i === lastIndex ? 'var(--c-neon)' : 'var(--c-black)'}
            stroke={i === lastIndex ? 'var(--c-black)' : lineColor}
            strokeWidth={2}
          />
        );
      })}
    </svg>
  );
}
