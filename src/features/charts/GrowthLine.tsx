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
  lineColor = 'var(--c-blue)',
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
  const labelEvery = data.length > 8 ? 2 : 1;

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
        stroke="rgba(242,238,227,0.14)"
        strokeWidth={1}
        strokeDasharray="3 5"
      />
      <text
        x={W - padX}
        y={y(maxGrade) - 6}
        textAnchor="end"
        style={{ fontFamily: 'var(--f-mono)', fontSize: 9, fill: 'rgba(242,238,227,0.5)' }}
      >
        {gradeLabel(maxGrade)}
      </text>
      <line
        x1={padX} x2={W - padX}
        y1={height - bottom} y2={height - bottom}
        stroke="rgba(242,238,227,0.35)"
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

      {valid.map((d) => {
        const i = data.indexOf(d);
        return (
          <circle
            key={d.ym}
            className={styles.dot}
            style={{ '--i': i } as CSSProperties}
            cx={x(i)}
            cy={y(d.hardestSend as number)}
            r={4}
            fill="var(--c-paper)"
            stroke={lineColor}
            strokeWidth={2.5}
          />
        );
      })}

      {showPB && (
        <g className={styles.pb}>
          <g transform={`rotate(-6 ${pbStickerX} ${pbY - 20})`}>
            <rect
              x={pbStickerX - 17}
              y={pbY - 30}
              width={34}
              height={18}
              fill="var(--c-neon)"
              stroke="var(--c-black)"
              strokeWidth={2}
            />
            <text
              x={pbStickerX}
              y={pbY - 17}
              textAnchor="middle"
              style={{ fontFamily: 'var(--f-display)', fontSize: 12, fill: 'var(--c-black)', letterSpacing: '0.04em' }}
            >
              PB!
            </text>
          </g>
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
            style={{ fontFamily: 'var(--f-mono)', fontSize: 9, fill: 'rgba(242,238,227,0.6)' }}
          >
            {Number(d.ym.slice(5))}月
          </text>
        ) : null;
      })}
    </svg>
  );
}
