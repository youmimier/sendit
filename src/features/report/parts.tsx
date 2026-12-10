// W4 私有的图表 / 动效小件:难度条、迷你分布、月度热力日历、数字滚动。
// 通用原语(岩点 / 贴纸 / 涂鸦 / 撕纸边)已改用 W1 的 src/ui,这里不再重复实现。
// 注意:海报导出链路里禁止使用 mix-blend-mode 与 filter(iOS 渲染不一致),这里全部是纯色块 + SVG。
import { useEffect, useRef, useState } from 'react';
import type { Grade } from '@/types';
import { daysInMonth, parseDate } from '@/lib/date';
import { gradeColor, gradeLabel, gradeTextColor } from '@/lib/grades';
import s from './parts.module.css';

const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');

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
export function MiniGradeBars({ dist, color = 'var(--line-ink)' }: { dist: DistItem[]; color?: string }) {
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

/** 攀爬柱:竖向难度柱,最高的一根插旗(战报第 4 张的主角) */
export function GradeColumns({ dist, highlight = null }: { dist: DistItem[]; highlight?: Grade | null }) {
  const rows = dist.filter((d) => d.total > 0);
  if (rows.length === 0) return <p className={s.barsEmpty}>这个月一条都没记。</p>;
  const max = Math.max(...rows.map((d) => d.total));
  return (
    <div className={s.cols} role="img" aria-label="本月难度分布">
      {rows.map((d) => {
        const isTop = d.total === max;
        return (
          <div key={d.grade} className={cx(s.colSlot, highlight === d.grade && s.colHot)}>
            <div
              className={s.colBar}
              style={{
                height: `${Math.max(10, (d.total / max) * 82)}%`,
                background: gradeColor(d.grade),
                color: gradeTextColor(d.grade),
              }}
            >
              <span className={s.colCount}>{d.total}</span>
              {isTop && (
                <svg className={s.flag} viewBox="0 0 40 44" aria-hidden="true">
                  <path d="M7 42V5" stroke="var(--line-ink)" strokeWidth="4" strokeLinecap="round" />
                  <path
                    d="M9 6h22l-6 8 6 8H9z"
                    fill="var(--flash)"
                    stroke="var(--line-ink)"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
            <span className={s.colGrade}>{gradeLabel(d.grade)}</span>
          </div>
        );
      })}
    </div>
  );
}
