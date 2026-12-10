import { useEffect, useState } from 'react';
import type { Grade } from '@/types';
import { gradeLabel, gradeTier } from '@/lib/grades';
import { daysInMonth, parseDate } from '@/lib/date';
import { BigBananaSpark } from '@/ui';
import s from './parts.module.css';

const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');

/* ---------------- 数字滚动 ---------------- */

export function useCountUp(target: number, active: boolean, duration = 620): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (!active) {
      setValue(target);
      return;
    }
    const reduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setValue(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration]);

  return value;
}

/* ---------------- 月度热力日历（Apple Fitness 风格） ---------------- */

const WEEK_HEADS = ['一', '二', '三', '四', '五', '六', '日'];

export function MonthHeat({
  ym,
  counts,
  accent = 'banana',
}: {
  ym: string;
  counts: Record<string, number>;
  accent?: 'banana' | 'neon' | 'orange' | 'blue' | 'black';
}) {
  const total = daysInMonth(ym);
  const firstDow = (parseDate(`${ym}-01`).getDay() + 6) % 7; // 周一 = 0
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const tone = accent === 'neon' ? 'banana' : accent;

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
              className={cx(s.heatCell, s[`heat_${tone}_${lv}`])}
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

/* ---------------- 难度色阶（Apple × Big Banana 调校） ---------------- */

const BAR_GRAD: Record<'neon' | 'blue' | 'orange' | 'black', { bg: string; fg: string }> = {
  neon: { bg: 'linear-gradient(180deg, #FFE44D 0%, #FFD000 100%)', fg: '#1B1917' },
  blue: { bg: 'linear-gradient(180deg, #389BFF 0%, #007AFF 100%)', fg: '#FFFFFF' },
  orange: { bg: 'linear-gradient(180deg, #FF7D3B 0%, #FF5A1F 100%)', fg: '#FFFFFF' },
  black: { bg: 'linear-gradient(180deg, #32323A 0%, #18181B 100%)', fg: '#FFE047' },
};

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
      {rows.map((d) => {
        const pal = BAR_GRAD[gradeTier(d.grade)];
        return (
          <div key={d.grade} className={cx(s.barRow, highlight === d.grade && s.barRowHot)}>
            <span className={s.barGrade} style={{ background: pal.bg, color: pal.fg }}>
              {gradeLabel(d.grade)}
            </span>
            <span className={s.barTrack}>
              <span
                className={s.barFill}
                style={{ width: `${Math.max(8, (d.total / max) * 100)}%`, background: pal.bg }}
              />
            </span>
            <span className={s.barNum}>{d.total}</span>
          </div>
        );
      })}
    </div>
  );
}

/** 海报里的迷你分布：干净圆角竖柱，无 filter / color-mix，100% 适配 PNG 导出 */
export function MiniGradeBars({
  dist,
  color = '#1B1917',
  highlightColor,
  labelColor,
}: {
  dist: DistItem[];
  color?: string;
  highlightColor?: string;
  labelColor?: string;
}) {
  const rows = dist.filter((d) => d.total > 0);
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div className={s.miniBars} aria-hidden="true">
      {rows.map((d) => {
        const isTop = d.total === max;
        return (
          <span key={d.grade} className={s.miniCol}>
            <span className={s.miniBarArea}>
              <span
                className={s.miniFill}
                style={{
                  height: `${Math.max(14, (d.total / max) * 100)}%`,
                  background: isTop && highlightColor ? highlightColor : color,
                }}
              />
            </span>
            <span className={s.miniLabel} style={labelColor ? { color: labelColor } : undefined}>
              {gradeLabel(d.grade)}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** 攀爬柱：圆润苹果风竖向难度柱，最高柱顶戴金色星芒（战报第 4 张主角） */
export function GradeColumns({ dist, highlight = null }: { dist: DistItem[]; highlight?: Grade | null }) {
  const rows = dist.filter((d) => d.total > 0);
  if (rows.length === 0) return <p className={s.barsEmpty}>这个月一条都没记。</p>;
  const max = Math.max(...rows.map((d) => d.total));
  return (
    <div className={s.cols} role="img" aria-label="本月难度分布">
      {rows.map((d) => {
        const isTop = d.total === max;
        const pal = BAR_GRAD[gradeTier(d.grade)];
        return (
          <div key={d.grade} className={cx(s.colSlot, highlight === d.grade && s.colHot)}>
            <div
              className={s.colBar}
              style={{
                height: `${Math.max(16, (d.total / max) * 80)}%`,
                background: pal.bg,
                color: pal.fg,
              }}
            >
              <span className={s.colCount}>{d.total}</span>
              {isTop && (
                <span className={s.crown} aria-hidden="true">
                  <BigBananaSpark size={18} />
                </span>
              )}
            </div>
            <span className={s.colGrade}>{gradeLabel(d.grade)}</span>
          </div>
        );
      })}
    </div>
  );
}
