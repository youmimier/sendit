import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import type { HeatCell } from '@/lib/stats';
import { parseDate, toDateStr } from '@/lib/date';
import { haptic } from '@/ui/haptic';
import ChartEmpty from './ChartEmpty';
import styles from './Heatmap.module.css';

export interface HeatmapProps {
  cells: HeatCell[];
  showWeekdays?: boolean;
  /** 点中某一天（只对有记录的格子触发） */
  onPickDay?: (date: string) => void;
  /**
   * 格子矩形之外还愿意认的容差（px）。只用来吃掉格子之间 2px 的缝,
   * 别调大:调大了会把相邻空白格的边缘也算进来,点空白日却打开了隔壁那天。
   */
  maxDistancePx?: number;
  /** 外层折叠区收起时传 false，避免 aria-hidden 内出现可聚焦节点 */
  interactive?: boolean;
}

const WD = ['一', '二', '三', '四', '五', '六', '日'];

/** 当天线路条数 → 阳光香蕉 4 阶亮度（#F2F0E8 → #FFF0A6 → #FFD200 → #FF621F） */
function levelOf(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 6) return 2;
  return 3;
}

/**
 * 阳光香蕉热力日历：近 N 周，6px 圆角方格，点击当天弹出苹果白抽屉查看场次。
 */
export default function Heatmap({
  cells,
  showWeekdays = true,
  onPickDay,
  maxDistancePx = 2,
  interactive = true,
}: HeatmapProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [cells.length, interactive]);

  /**
   * 手指坐标 → 命中的「有记录」格子。
   * 用**格子矩形**判定,不用半径:半径(原来 34px)会把相邻空白格靠边的 11px 也算进来,
   * 点空白日却打开了隔壁那天。格子本身 44×44,里面的岩点只有 34×34,余量已经够宽容。
   */
  const pickAt = (clientX: number, clientY: number): string | null => {
    const root = gridRef.current;
    if (!root) return null;
    let best: { date: string; d: number } | null = null;
    root.querySelectorAll<HTMLElement>('[data-date][data-has="1"]').forEach((el) => {
      const r = el.getBoundingClientRect();
      // 点到矩形外的距离(点在矩形内为 0)
      const dx = Math.max(r.left - clientX, 0, clientX - r.right);
      const dy = Math.max(r.top - clientY, 0, clientY - r.bottom);
      const d = Math.hypot(dx, dy);
      if (!best || d < best.d) best = { date: el.dataset.date!, d };
    });
    const hit = best as { date: string; d: number } | null;
    return hit && hit.d <= maxDistancePx ? hit.date : null;
  };

  const onClick = (e: MouseEvent) => {
    // interactive=false 时格子已经 aria-hidden、也不可聚焦,鼠标点击同样不该生效
    if (!onPickDay || !interactive) return;
    const date = pickAt(e.clientX, e.clientY);
    if (date) {
      haptic('light');
      onPickDay(date);
    }
  };

  if (cells.length === 0) {
    return <ChartEmpty label="还没有攀岩记录" height={140} />;
  }

  const first = cells[0];
  const offset = (parseDate(first.date).getDay() + 6) % 7; // 周一 = 0
  const total = offset + cells.length;
  const weeks = Math.ceil(total / 7);
  const today = toDateStr();

  return (
    <div className={styles.wrap}>
      <div className={styles.body}>
        {showWeekdays && (
          <div className={styles.weekdays} aria-hidden="true">
            {Array.from({ length: 7 }, (_, d) => (
              <span key={d} className={styles.weekday}>
                {d % 2 === 0 ? WD[d] : ''}
              </span>
            ))}
          </div>
        )}
        <div ref={scrollRef} className={`${styles.scroller} no-scrollbar`}>
          <div
            ref={gridRef}
            className={`${styles.grid} ${onPickDay && interactive ? styles.pickable : ''}`}
            onClick={onClick}
            style={{ gridTemplateColumns: `repeat(${weeks}, 44px)` }}
            role={onPickDay ? 'group' : 'img'}
            aria-label={`最近 ${weeks} 周的攀岩热力图,共 ${cells.reduce((n, c) => n + c.count, 0)} 条线路`}
          >
            {cells.map((c, i) => {
              const pos = offset + i;
              const week = Math.floor(pos / 7);
              const dow = pos % 7;
              const level = levelOf(c.count);
              const isToday = c.date === today;
              return (
                <span
                  key={c.date}
                  className={`${styles.cell} ${isToday ? styles.today : ''}`}
                  data-level={level}
                  data-date={c.date}
                  data-has={c.count > 0 ? '1' : '0'}
                  {...(onPickDay && interactive && c.count > 0
                    ? {
                        role: 'button',
                        tabIndex: 0,
                        'aria-label': `${c.date} ${c.count} 条线路,查看这天`,
                        onKeyDown: (e: KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            haptic('light');
                            onPickDay(c.date);
                          }
                        },
                      }
                    : { 'aria-hidden': true })}
                  style={{ gridColumn: week + 1, gridRow: dow + 1 }}
                  title={`${c.date} · ${c.count} 条`}
                >
                  <i className={styles.tile} aria-hidden="true" />
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.legend} aria-hidden="true">
        <span className={styles.legendLabel}>少</span>
        {[0, 1, 2, 3].map((l) => (
          <span key={l} className={styles.legendSwatch} data-level={l} />
        ))}
        <span className={styles.legendLabel}>多</span>
      </div>
    </div>
  );
}
