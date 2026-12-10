import type { CSSProperties } from 'react';
import type { MonthBucket } from '@/lib/stats';
import ChartEmpty from './ChartEmpty';
import { rateRuns } from './trend';
import styles from './TrendChart.module.css';

export interface TrendChartProps {
  data: MonthBucket[];
  height?: number;
  barColor?: string;
  lineColor?: string;
}

const W = 360;

/**
 * 月度趋势:柱 = 当月线路数,折线 = 完攀率(0–100%)。
 * 没去攀岩的月份折线断开,不画 0%(见 trend.ts 的 rateRuns)。
 * 纯展示组件,数据由参数传入。
 */
export default function TrendChart({
  data,
  height = 200,
  barColor = 'var(--surface-paper)',
  lineColor = 'var(--accent)',
}: TrendChartProps) {
  if (data.length === 0 || data.every((d) => d.sessions === 0)) {
    return <ChartEmpty label="还没有月度数据" hint="记几次攀岩,趋势就出来了" height={height} />;
  }

  const padX = 12;
  const top = 16;
  const bottom = 28;
  const plotH = height - top - bottom;
  const slot = (W - padX * 2) / data.length;
  const barW = Math.max(5, Math.min(slot * 0.46, 20));
  const maxClimbs = Math.max(1, ...data.map((d) => d.climbs));
  // 月份标签按宽度稀释:最多 8 个;跨年时带年份
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const labelOf = (ym: string) =>
    data.length > 12 ? `${ym.slice(2, 4)}年${Number(ym.slice(5))}月` : `${Number(ym.slice(5))}月`;

  const rateY = (rate: number) => top + (1 - Math.max(0, Math.min(1, rate))) * plotH;
  const cx = (i: number) => padX + slot * i + slot / 2;
  const runs = rateRuns(data);

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label="月度趋势:每月线路数与完攀率"
      className={styles.root}
    >
      {/* 网格:0 / 50 / 100% 完攀率 */}
      {[0, 0.5, 1].map((r) => (
        <line
          key={r}
          x1={padX} x2={W - padX}
          y1={rateY(r)} y2={rateY(r)}
          stroke="var(--line)"
          strokeWidth={1}
          strokeDasharray={r === 0 ? '0' : '3 5'}
        />
      ))}

      {/* 次数柱 */}
      {data.map((d, i) => {
        const h = d.climbs === 0 ? 2 : Math.max(3, (d.climbs / maxClimbs) * plotH);
        return (
          <rect
            key={d.ym}
            className={styles.bar}
            style={{ '--i': i } as CSSProperties}
            x={cx(i) - barW / 2}
            y={height - bottom - h}
            width={barW}
            height={h}
            fill={d.climbs === 0 ? 'var(--line)' : barColor}
          />
        );
      })}

      {/* 完攀率折线:空月断线;黑描边打底,压过荧光柱时也能看清 */}
      {runs.map((run, ri) => {
        if (run.length < 2) return null;
        const d = `M${run.map((p) => `${cx(p.index).toFixed(2)},${rateY(p.rate).toFixed(2)}`).join('L')}`;
        return (
          <g key={`run${ri}`}>
            <path
              d={d}
              pathLength={1}
              className={styles.line}
              fill="none"
              stroke="var(--surface-0)"
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              pathLength={1}
              className={styles.line}
              fill="none"
              stroke={lineColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
      {runs.map((run) =>
        run.map((p) => (
          <circle
            key={data[p.index].ym}
            className={styles.dot}
            style={{ '--i': p.index } as CSSProperties}
            cx={cx(p.index)}
            cy={rateY(p.rate)}
            r={3}
            fill={lineColor}
            stroke="var(--surface-0)"
            strokeWidth={1.5}
          />
        )),
      )}

      {/* 月份标签 */}
      {data.map((d, i) => {
        const show = (data.length - 1 - i) % labelEvery === 0;
        return show ? (
          <text
            key={d.ym}
            x={cx(i)}
            y={height - 9}
            textAnchor="middle"
            style={{ fontFamily: 'var(--f-mono)', fontSize: 9, fill: 'var(--text-2)' }}
          >
            {labelOf(d.ym)}
          </text>
        ) : null;
      })}
    </svg>
  );
}
