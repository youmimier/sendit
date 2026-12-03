// W4 私有视觉原语(暂存)。W1 的 src/ui/ 合并后建议上收:Hold / Sticker / MarkerCircle / GradeBars / MonthHeat。
// 注意:海报导出链路里禁止使用 mix-blend-mode 与 filter(iOS 渲染不一致),这里的实现全部是纯色块 + SVG。
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Grade } from '@/types';
import { gradeColor, gradeLabel, gradeTextColor } from '@/lib/grades';
import { daysInMonth, parseDate } from '@/lib/date';
import s from './parts.module.css';

const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');

/* ---------------- 岩点 ---------------- */

const HOLD_PATHS = [
  'M50 6c18 0 34 12 38 30 4 18-6 36-22 44-16 8-36 6-48-6S2 42 8 26 32 6 50 6z',
  'M18 20c10-12 30-14 44-6s26 26 22 42-20 28-36 26S14 70 10 54 8 32 18 20z',
  'M50 4l40 26v40L50 96 10 70V30z',
  'M30 10h44l-8 34 26 22-30 24-40-6L8 48z',
  'M50 8c22 0 40 18 40 40 0 18-12 34-28 40H38C22 82 10 66 10 48 10 26 28 8 50 8z',
];

export function Hold({
  variant = 0,
  color = 'var(--c-neon)',
  className,
  style,
}: {
  variant?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const path = HOLD_PATHS[Math.abs(variant) % HOLD_PATHS.length];
  return (
    <svg viewBox="0 0 100 100" className={cx(s.hold, className)} style={style} aria-hidden="true">
      <path d={path} fill={color} stroke="var(--c-black)" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="50" cy="48" r="5" fill="var(--c-black)" opacity="0.45" />
    </svg>
  );
}

/* ---------------- 贴纸 ---------------- */

export type StickerTone = 'neon' | 'orange' | 'blue' | 'paper' | 'black';

export function Sticker({
  children,
  tone = 'neon',
  rotate = -4,
  className,
  style,
}: {
  children: ReactNode;
  tone?: StickerTone;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={cx(s.sticker, s[`tone_${tone}`], className)}
      style={{ transform: `rotate(${rotate}deg)`, ...style }}
    >
      {children}
    </span>
  );
}

/* ---------------- 涂鸦圈注 ---------------- */

export function MarkerCircle({
  children,
  color = 'var(--c-orange)',
  className,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span className={cx(s.marker, className)}>
      <svg className={s.markerSvg} viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M182 52c-2 20-38 34-84 34S16 74 16 52 50 16 96 16s88 14 86 36z"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M175 56c-6 16-38 27-79 27S22 73 21 55 52 22 94 22s84 13 81 34z"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          opacity="0.75"
        />
      </svg>
      <span className={s.markerInner}>{children}</span>
    </span>
  );
}

/* ---------------- 数字滚动 ---------------- */

export function useCountUp(target: number, active = true, duration = 800): number {
  const [value, setValue] = useState(active ? 0 : target);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;
    const reduce =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || duration <= 0) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, active, duration]);

  return value;
}

/* ---------------- 月度热力日历 ---------------- */

const WEEK_HEADS = ['一', '二', '三', '四', '五', '六', '日'];

export function MonthHeat({
  ym,
  counts,
  accent = 'neon',
}: {
  ym: string;
  counts: Record<string, number>;
  accent?: 'neon' | 'orange' | 'blue' | 'black';
}) {
  const total = daysInMonth(ym);
  const firstDow = (parseDate(`${ym}-01`).getDay() + 6) % 7; // 周一 = 0
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className={s.heat} role="img" aria-label={`${ym} 出勤日历`}>
      <div className={s.heatHead}>
        {WEEK_HEADS.map((w) => (
          <span key={w} className={s.heatHeadCell}>
            {w}
          </span>
        ))}
      </div>
      <div className={s.heatGrid}>
        {cells.map((d, i) => {
          if (d === null) return <span key={`e${i}`} className={s.heatEmpty} />;
          const key = `${ym}-${String(d).padStart(2, '0')}`;
          const n = counts[key] ?? 0;
          const lv = n === 0 ? 0 : n <= 3 ? 1 : n <= 7 ? 2 : 3;
          return (
            <span
              key={key}
              className={cx(s.heatCell, s[`heat_${accent}_${lv}`])}
              title={`${d} 日 · ${n} 条`}
            >
              <span className={s.heatDay}>{d}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- 难度条 ---------------- */

export interface DistItem {
  grade: Grade;
  total: number;
}

export function GradeBars({
  dist,
  highlight = null,
  labels = { left: '难度', right: '条数' },
}: {
  dist: DistItem[];
  highlight?: Grade | null;
  labels?: { left: string; right: string };
}) {
  const max = Math.max(1, ...dist.map((d) => d.total));
  const rows = dist.filter((d) => d.total > 0);
  return (
    <div className={s.bars}>
      <div className={s.barsHead}>
        <span>{labels.left}</span>
        <span>{labels.right}</span>
      </div>
      {rows.length === 0 && <p className={s.barsEmpty}>这个月一条都没记。</p>}
      {rows.map((d) => (
        <div key={d.grade} className={cx(s.barRow, highlight === d.grade && s.barRowHot)}>
          <span className={s.barGrade} style={{ background: gradeColor(d.grade), color: gradeTextColor(d.grade) }}>
            {gradeLabel(d.grade)}
          </span>
          <span className={s.barTrack}>
            <span
              className={s.barFill}
              style={{ width: `${Math.max(6, (d.total / max) * 100)}%`, background: gradeColor(d.grade) }}
            />
          </span>
          <span className={s.barNum}>{d.total}</span>
        </div>
      ))}
    </div>
  );
}

/** 海报里的迷你分布:竖条,无文字滚动 */
export function MiniGradeBars({
  dist,
  color = 'var(--c-black)',
}: {
  dist: DistItem[];
  color?: string;
}) {
  const rows = dist.filter((d) => d.total > 0);
  const max = Math.max(1, ...rows.map((d) => d.total));
  return (
    <div className={s.miniBars} aria-hidden="true">
      {rows.map((d) => (
        <span key={d.grade} className={s.miniCol}>
          <span
            className={s.miniFill}
            style={{ height: `${Math.max(10, (d.total / max) * 100)}%`, background: color }}
          />
          <span className={s.miniLabel}>{gradeLabel(d.grade)}</span>
        </span>
      ))}
    </div>
  );
}
