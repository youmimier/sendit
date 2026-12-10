import { useId, type CSSProperties } from 'react';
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

/** 圆顶竖柱 path */
function roundedTopBar(x: number, y: number, w: number, h: number): string {
  const rt = Math.min(w / 2, h / 2, 8);
  const rb = Math.min(2.5, h / 2, w / 2);
  const x2 = x + w;
  const y2 = y + h;
  return [
    `M${x.toFixed(2)},${(y + rt).toFixed(2)}`,
    `Q${x.toFixed(2)},${y.toFixed(2)} ${(x + rt).toFixed(2)},${y.toFixed(2)}`,
    `L${(x2 - rt).toFixed(2)},${y.toFixed(2)}`,
    `Q${x2.toFixed(2)},${y.toFixed(2)} ${x2.toFixed(2)},${(y + rt).toFixed(2)}`,
    `L${x2.toFixed(2)},${(y2 - rb).toFixed(2)}`,
    `Q${x2.toFixed(2)},${y2.toFixed(2)} ${(x2 - rb).toFixed(2)},${y2.toFixed(2)}`,
    `L${(x + rb).toFixed(2)},${y2.toFixed(2)}`,
    `Q${x.toFixed(2)},${y2.toFixed(2)} ${x.toFixed(2)},${(y2 - rb).toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * 月度趋势：圆顶香蕉金柱 = 当月线路数，森林绿折线 = 完攀率（0–100%）。
 * 没去攀岩的月份折线断开，不画 0%（见 trend.ts 的 rateRuns）。
 */
export default function TrendChart({
  data,
  height = 192,
  barColor,
  lineColor = 'var(--send)',
}: TrendChartProps) {
  const uid = useId().replace(/:/g, '');

  // 走到这里说明「这个窗口里没有线路记录」,不一定是「一条记录都没有」:
  // 数据页只在有记录时才渲染图表,所以老用户(比如半年没去)看到的是空窗口。
  // 判据用 climbs 而不是 sessions —— 开了场次但没记线路,趋势图同样没东西可画。
  if (data.length === 0 || data.every((d) => d.climbs === 0)) {
    return <ChartEmpty label="这段时间没有线路记录" hint="换个时间范围，或者去爬一次" height={height} />;
  }

  const padX = 14;
  const top = 16;
  const bottom = 28;
  const plotH = height - top - bottom;
  const slot = (W - padX * 2) / data.length;
  const barW = Math.max(8, Math.min(slot * 0.48, 20));
  const maxClimbs = Math.max(1, ...data.map((d) => d.climbs));
  // 月份标签按宽度稀释:最多 8 个;跨年时带年份
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const labelOf = (ym: string) =>
    data.length > 12 ? `${ym.slice(2, 4)}年${Number(ym.slice(5))}月` : `${Number(ym.slice(5))}月`;

  const rateY = (rate: number) => top + (1 - Math.max(0, Math.min(1, rate))) * plotH;
  const cx = (i: number) => padX + slot * i + slot / 2;
  const runs = rateRuns(data);
  const gradId = `trend-bar-${uid}`;
  const fillBar = barColor ?? `url(#${gradId})`;

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label="月度趋势:每月线路数与完攀率"
      className={styles.root}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE138" />
          <stop offset="100%" stopColor="#FFC800" />
        </linearGradient>
      </defs>

      {/* 极轻水平参考线：0 / 50 / 100%（刻度文字在最后单独画，见下方） */}
      {[0, 0.5, 1].map((r) => (
        <line
          key={r}
          x1={padX}
          x2={W - padX}
          y1={rateY(r)}
          y2={rateY(r)}
          stroke={r === 0 ? 'var(--line-strong)' : 'var(--grid-line)'}
          strokeWidth={1}
          strokeDasharray={r === 0 ? undefined : '3 4'}
        />
      ))}

      {/* 圆顶线路数柱 */}
      {data.map((d, i) => {
        const h = d.climbs === 0 ? 4 : Math.max(8, (d.climbs / maxClimbs) * plotH);
        const y = height - bottom - h;
        return (
          <path
            key={d.ym}
            className={styles.bar}
            style={{ '--i': i } as CSSProperties}
            d={roundedTopBar(cx(i) - barW / 2, y, barW, h)}
            fill={d.climbs === 0 ? 'var(--surface-2)' : fillBar}
          />
        );
      })}

      {/* 完攀率折线：白底柔边打底，压过香蕉金柱依然清爽 */}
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
              stroke="var(--surface-1)"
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
              strokeWidth={2.6}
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
            r={3.6}
            fill="var(--surface-1)"
            stroke={lineColor}
            strokeWidth={2.2}
          />
        )),
      )}

      {/* 完攀率刻度：必须画在柱子和折线之后。
          原来跟参考线一起画在前面，最后一根柱子会把「50%」的 5 盖掉，只剩「)%」。 */}
      {[0.5, 1].map((r) => (
        <text
          key={`axis${r}`}
          x={W - padX}
          y={rateY(r) - 4}
          textAnchor="end"
          style={{
            fontFamily: 'var(--f-mono)',
            fontSize: 8.5,
            fill: 'var(--text-3)',
            // 描一圈底色，压在柱子上也读得清
            paintOrder: 'stroke',
            stroke: 'var(--surface-1)',
            strokeWidth: 3,
            strokeLinejoin: 'round',
          }}
        >
          {Math.round(r * 100)}%
        </text>
      ))}

      {/* 月份标签 */}
      {data.map((d, i) => {
        const show = (data.length - 1 - i) % labelEvery === 0;
        return show ? (
          <text
            key={d.ym}
            x={cx(i)}
            y={height - 9}
            textAnchor="middle"
            style={{ fontFamily: 'var(--f-body)', fontSize: 10, fontWeight: 600, fill: 'var(--text-2)' }}
          >
            {labelOf(d.ym)}
          </text>
        ) : null;
      })}
    </svg>
  );
}
