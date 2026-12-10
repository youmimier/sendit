import type { CSSProperties } from 'react';
import type { ProgressPoint } from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import ChartEmpty from './ChartEmpty';
import styles from './GrowthLine.module.css';

export interface GrowthLineProps {
  data: ProgressPoint[];
  height?: number;
  lineColor?: string;
  /** 最高点是否贴 PB! 贴纸 */
  showPB?: boolean;
}

const W = 360;

/**
 * 成长曲线:每月最高完攀难度,最高点贴 PB! 贴纸。
 * 空月断线(不插值),避免误读。
 */
export default function GrowthLine({
  data,
  height = 190,
  lineColor = 'var(--data)',
  showPB = true,
}: GrowthLineProps) {
  const valid = data.filter((d) => d.hardestSend !== null);

  if (data.length === 0 || valid.length === 0) {
    return <ChartEmpty label="还没有完攀记录" hint="完攀一条,曲线就有了第一个点" height={height} />;
  }

  const padX = 14;
  // 顶部留够 PB 贴纸的高度(贴纸在最高点上方 30px),否则会画到画布外面
  const top = 36;
  const bottom = 28;
  const plotH = height - top - bottom;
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

  // 连续的点连成段,空月断开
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

  const pb = valid.reduce((best, d) => ((d.hardestSend as number) > (best.hardestSend as number) ? d : best), valid[0]);
  const pbIndex = data.indexOf(pb);
  const pbX = x(pbIndex);
  const pbY = y(pb.hardestSend as number);
  // 贴纸 34px 宽:最高点在首/末月时往里收,别画到画布外面
  const pbStickerX = Math.min(W - padX - 18, Math.max(padX + 18, pbX));

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="img"
      aria-label={`成长曲线:每月最高完攀难度,最高 ${gradeLabel(pb.hardestSend as number)}`}
      className={styles.root}
    >
      {/* 顶线(最高难度参考) */}
      <line
        x1={padX} x2={W - padX}
        y1={y(maxGrade)} y2={y(maxGrade)}
        stroke="var(--line)"
        strokeWidth={1}
        strokeDasharray="3 5"
      />
      <text
        x={W - padX}
        y={y(maxGrade) - 6}
        textAnchor="end"
        style={{ fontFamily: 'var(--f-mono)', fontSize: 9, fill: 'var(--text-2)' }}
      >
        {gradeLabel(maxGrade)}
      </text>
      <line
        x1={padX} x2={W - padX}
        y1={height - bottom} y2={height - bottom}
        stroke="var(--line-strong)"
        strokeWidth={1.5}
      />

      {segments.map((seg, si) =>
        seg.length > 1 ? (
          <path
            key={`seg${si}`}
            className={styles.line}
            d={`M${seg.map((p) => `${x(p.i).toFixed(2)},${y(p.grade).toFixed(2)}`).join('L')}`}
            pathLength={1}
            fill="none"
            stroke={lineColor}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null,
      )}

      {showDots && valid.map((d) => {
        const i = data.indexOf(d);
        return (
          <circle
            key={d.ym}
            className={styles.dot}
            style={{ '--i': i } as CSSProperties}
            cx={x(i)}
            cy={y(d.hardestSend as number)}
            r={4}
            fill="var(--surface-paper)"
            stroke={lineColor}
            strokeWidth={2.5}
          />
        );
      })}

      {showPB && (
        <g className={styles.pb}>
          <rect
            x={pbStickerX - 18}
            y={pbY - 28}
            width={36}
            height={18}
            rx={4}
            fill="var(--accent)"
            stroke="var(--line-ink)"
            strokeWidth={1.5}
          />
          <text
            x={pbStickerX}
            y={pbY - 15}
            textAnchor="middle"
            style={{ fontFamily: 'var(--f-display)', fontSize: 11, fill: 'var(--on-accent)', letterSpacing: '0.04em' }}
          >
            PB
          </text>
        </g>
      )}

      {data.map((d, i) => {
        const show = (data.length - 1 - i) % labelEvery === 0;
        return show ? (
          <text
            key={d.ym}
            x={x(i)}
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
