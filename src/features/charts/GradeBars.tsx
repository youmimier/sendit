import { useId, type CSSProperties } from 'react';
import type { GradeBucket } from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import ChartEmpty from './ChartEmpty';
import styles from './GradeBars.module.css';

export interface GradeBarsProps {
  data: GradeBucket[];
  /** 画布高度(px),宽度按 360 等比缩放 */
  height?: number;
  /** 当前高亮的难度;null = 不高亮 */
  selectedGrade?: number | null;
  onSelect?: (grade: number) => void;
  /** 完攀段颜色 */
  sendColor?: string;
  /** Flash 段颜色 */
  flashColor?: string;
}

/** 不规则"岩点"多边形,柱子顶端的那颗石头 */
function rockPath(cx: number, cy: number, r: number): string {
  const angles = [0, 50, 104, 156, 208, 258, 312];
  const pts = angles.map((deg, i) => {
    const rad = (deg * Math.PI) / 180;
    const rr = r * (i % 2 === 0 ? 1 : 0.8);
    return `${(cx + Math.cos(rad) * rr).toFixed(2)},${(cy + Math.sin(rad) * rr).toFixed(2)}`;
  });
  return `M${pts.join('L')}Z`;
}

const labelStyle: CSSProperties = {
  fontFamily: 'var(--f-mono)',
  fontSize: 9,
  fill: 'var(--c-paper)',
  letterSpacing: '0.02em',
};

/**
 * 难度分布「攀爬柱」:每级一根柱,自下而上堆叠 完攀 / Flash / 未完成,柱顶落一颗岩点。
 * 纯展示组件,不依赖 store。
 */
export default function GradeBars({
  data,
  height = 210,
  selectedGrade = null,
  onSelect,
  sendColor = 'var(--c-neon)',
  flashColor = 'var(--c-orange)',
}: GradeBarsProps) {
  if (data.length === 0) {
    return <ChartEmpty label="还没有线路记录" hint="去爬一条,这里就长出来了" height={height} />;
  }

  const W = 360;
  const padX = 8;
  const top = 30;
  const bottom = 24;
  const plotH = height - top - bottom;
  const slot = (W - padX * 2) / data.length;
  const barW = Math.max(6, Math.min(slot - 6, 24));
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  const showTotals = data.length <= 9;
  const baseY = height - bottom;
  // 「未完成」用斜线纹理,和实心色块区分;id 唯一,避免同页多图表互相覆盖
  const hatchId = `hatch-${useId().replace(/:/g, '')}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      role="group"
      aria-label="难度分布:每个 V 级的线路数量"
      className={styles.root}
    >
      <defs>
        <pattern
          id={hatchId}
          width={7}
          height={7}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1={0} y1={0} x2={0} y2={7} stroke="rgba(242,238,227,0.5)" strokeWidth={2.5} />
        </pattern>
      </defs>

      {/* 基线 */}
      <line
        x1={padX} x2={W - padX}
        y1={baseY} y2={baseY}
        stroke="rgba(242,238,227,0.45)" strokeWidth={1.5}
      />

      {data.map((d, i) => {
        const cx = padX + slot * i + slot / 2;
        const h = d.total === 0 ? 0 : Math.max(4, (d.total / maxTotal) * plotH);
        const y = baseY - h;
        const sendsOnly = Math.max(0, d.sends - d.flashes);
        const sendH = d.total > 0 ? (sendsOnly / d.total) * h : 0;
        const flashH = d.total > 0 ? (d.flashes / d.total) * h : 0;
        const projH = Math.max(0, h - sendH - flashH);
        const dim = selectedGrade !== null && selectedGrade !== d.grade;
        const active = selectedGrade === d.grade;

        return (
          <g
            key={d.grade}
            className={styles.slot}
            style={{ opacity: dim ? 0.4 : 1 }}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={`${gradeLabel(d.grade)}:共 ${d.total} 条,完攀 ${d.sends} 条,Flash ${d.flashes} 条`}
            aria-pressed={onSelect ? active : undefined}
            onClick={onSelect ? () => onSelect(d.grade) : undefined}
            onKeyDown={
              onSelect
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(d.grade);
                    }
                  }
                : undefined
            }
          >
            {/* 命中区:整列(含柱顶岩点与底部 V 级标签)都可点,不只是柱子本身 */}
            {onSelect && (
              <rect
                x={padX + slot * i}
                y={2}
                width={slot}
                height={height - 4}
                fill="transparent"
                className={styles.hit}
              />
            )}

            {/* 柱体,自下而上堆叠 */}
            <g
              className={styles.bar}
              style={{ '--i': i } as CSSProperties}
            >
              {projH > 0 && (
                <rect
                  x={cx - barW / 2} y={y}
                  width={barW} height={projH}
                  fill={`url(#${hatchId})`}
                  stroke="rgba(242,238,227,0.32)"
                  strokeWidth={1}
                />
              )}
              {sendH > 0 && (
                <rect
                  x={cx - barW / 2} y={y + projH}
                  width={barW} height={sendH}
                  fill={sendColor}
                />
              )}
              {flashH > 0 && (
                <rect
                  x={cx - barW / 2} y={y + projH + sendH}
                  width={barW} height={flashH}
                  fill={flashColor}
                />
              )}
            </g>

            {/* 柱顶岩点;0 条的等级让岩点直接坐在基线上,不留半截空墩 */}
            <path
              d={rockPath(cx, d.total === 0 ? baseY - (active ? 9 : 7) : y - 10, active ? 9 : 7)}
              className={styles.rock}
              fill={active ? 'var(--c-paper)' : 'var(--c-black)'}
              stroke={
                active ? 'var(--c-neon)' : d.total === 0 ? 'rgba(242,238,227,0.35)' : 'var(--c-paper)'
              }
              strokeWidth={2}
            />

            {(showTotals || active) && d.total > 0 && (
              <text
                x={cx} y={y - 22}
                textAnchor="middle"
                style={{ ...labelStyle, fontSize: active ? 11 : 9, fill: active ? 'var(--c-neon)' : 'rgba(242,238,227,0.75)' }}
              >
                {d.total}
              </text>
            )}

            <text x={cx} y={height - 8} textAnchor="middle" style={labelStyle}>
              {gradeLabel(d.grade)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
