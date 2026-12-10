import { useId, type CSSProperties } from 'react';
import type { ProgressPoint } from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import ChartEmpty from './ChartEmpty';
import styles from './GrowthLine.module.css';

export interface GrowthLineProps {
  data: ProgressPoint[];
  height?: number;
  lineColor?: string;
  /** 是否给最高点盖 PB 胶囊 */
  showPB?: boolean;
}

const W = 360;

/**
 * 成长曲线：每月最高完攀难度（空月断线，不欺骗趋势）。
 */
export default function GrowthLine({
  data,
  height = 186,
  lineColor = 'var(--send)',
  showPB = true,
}: GrowthLineProps) {
  const uid = useId().replace(/:/g, '');
  const valid = data.filter((d) => d.hardestSend !== null);
  if (valid.length === 0) {
    return <ChartEmpty label="还没有完攀记录" hint="完攀第一条线，曲线就有了第一个点" height={height} />;
  }

  const padX = 18;
  // 顶部留够 PB 胶囊的高度，避免最高点贴顶出界
  const top = 36;
  const bottom = 28;
  const plotH = height - top - bottom;
  const baseY = height - bottom;
  const slot = (W - padX * 2) / Math.max(1, data.length - 1 || 1);
  const maxGrade = Math.max(1, ...valid.map((d) => d.hardestSend as number));
  const x = (i: number) => (data.length === 1 ? W / 2 : padX + slot * i);
  const y = (grade: number) => top + (1 - grade / maxGrade) * plotH;
  // 月份标签按宽度稀释:最多 6 个,否则长历史(几年)会糊成一片
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));
  // 点太多时只画线不画点:132 个月的点会连成一串珠子
  const showDots = data.length <= 24;
  // 跨年时标签带上年份,否则「1月」出现好几次,分不清是哪一年
  const labelOf = (ym: string) =>
    data.length > 12 ? `${ym.slice(2, 4)}年${Number(ym.slice(5))}月` : `${Number(ym.slice(5))}月`;

  const segments: { i: number; grade: number }[][] = [];
  let run: { i: number; grade: number }[] = [];
  data.forEach((d, i) => {
    if (d.hardestSend === null) {
      if (run.length > 0) segments.push(run);
      run = [];
    } else {
      run.push({ i, grade: d.hardestSend });
    }
  });
  if (run.length > 0) segments.push(run);

  const pb = valid.reduce(
    (best, d) => ((d.hardestSend as number) > (best.hardestSend as number) ? d : best),
    valid[0],
  );
  const pbIndex = data.indexOf(pb);
  const pbX = x(pbIndex);
  const pbY = y(pb.hardestSend as number);
  const clampedPbX = Math.max(26, Math.min(W - 26, pbX));
  const areaGradId = `growth-area-${uid}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label={`成长曲线:每月最高完攀难度,最高 ${gradeLabel(pb.hardestSend as number)}`}
      className={styles.root}
    >
      <defs>
        <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14A85D" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#14A85D" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 参考线 */}
      <line
        x1={padX}
        x2={W - padX}
        y1={y(maxGrade)}
        y2={y(maxGrade)}
        stroke="var(--grid-line)"
        strokeWidth={1}
        strokeDasharray="3 4"
      />
      <line
        x1={padX}
        x2={W - padX}
        y1={baseY}
        y2={baseY}
        stroke="var(--line-strong)"
        strokeWidth={1}
      />

      {/* 柔和面积渐变 */}
      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`area${si}`}
            className={styles.area}
            d={`M${x(seg[0].i).toFixed(2)},${baseY} L${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.grade).toFixed(2)}`).join(' L')} L${x(seg[seg.length - 1].i).toFixed(2)},${baseY} Z`}
            fill={`url(#${areaGradId})`}
          />
        ) : null,
      )}

      {/* 折线段 */}
      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`seg${si}`}
            className={styles.line}
            d={`M${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.grade).toFixed(2)}`).join('L')}`}
            pathLength={1}
            fill="none"
            stroke={lineColor}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null,
      )}

      {/* 节点：长历史（>24 月）隐藏圆点避免挤成珠串 */}
      {showDots && valid.map((d) => {
        const i = data.indexOf(d);
        const isPb = i === pbIndex;
        return (
          <circle
            key={d.ym}
            className={styles.dot}
            style={{ '--i': i } as CSSProperties}
            cx={x(i)}
            cy={y(d.hardestSend as number)}
            r={isPb ? 5 : 3.8}
            fill={isPb ? 'var(--banana)' : 'var(--surface-1)'}
            stroke={isPb ? 'var(--banana-ink)' : lineColor}
            strokeWidth={2.2}
          />
        );
      })}

      {/* 最高 PB 胶囊 */}
      {showPB && (
        <g className={styles.pb}>
          <rect
            x={clampedPbX - 20}
            y={Math.max(2, pbY - 27)}
            width={40}
            height={18}
            rx={9}
            fill="var(--banana)"
          />
          <text
            x={clampedPbX}
            y={Math.max(14, pbY - 15)}
            textAnchor="middle"
            style={{
              fontFamily: 'var(--f-display)',
              fontSize: 10.5,
              fontWeight: 800,
              fill: 'var(--banana-ink)',
              letterSpacing: '0.03em',
            }}
          >
            PB
          </text>
        </g>
      )}

      {/* 最高难度刻度：必须画在 PB 胶囊之后。
          PB 落在最后几个月时胶囊正好压在这个角上，原来先画就被盖成半截「V11」。 */}
      <text
        x={W - padX}
        y={y(maxGrade) - 6}
        textAnchor="end"
        style={{
          fontFamily: 'var(--f-mono)',
          fontSize: 9.5,
          fontWeight: 700,
          fill: 'var(--text-2)',
          paintOrder: 'stroke',
          stroke: 'var(--surface-1)',
          strokeWidth: 3,
          strokeLinejoin: 'round',
        }}
      >
        {gradeLabel(maxGrade)}
      </text>

      {data.map((d, i) => {
        const show = (data.length - 1 - i) % labelEvery === 0;
        return show ? (
          <text
            key={d.ym}
            x={x(i)}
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
