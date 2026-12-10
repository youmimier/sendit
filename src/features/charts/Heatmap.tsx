import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import type { HeatCell } from '@/lib/stats';
import { parseDate, toDateStr } from '@/lib/date';
import ChartEmpty from './ChartEmpty';
import styles from './Heatmap.module.css';

export interface HeatmapProps {
  /** 建议由 stats.heatmap() 产出:按日期升序、末位是今天 */
  cells: HeatCell[];
  showWeekdays?: boolean;
  /**
   * 点中「有记录的某天」时回调。不传 = 纯展示,格子不可点。
   * 格子现在是 44×44,直接点在格子上就行;命中仍按"离手指最近的有记录日"算,
   * maxDistancePx 默认 34(44px 格子的对角半径约 31px,留一点余量),空白日不响应。
   */
  onPickDay?: (date: string) => void;
  maxDistancePx?: number;
  /** 折叠态下设为 false，避免 aria-hidden 内出现可聚焦节点 */
  interactive?: boolean;
}

const WD = ['一', '二', '三', '四', '五', '六', '日'];

/** 当天条数 → 岩点亮度档位 */
function levelOf(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

/**
 * 热力日历:近 N 周,每格是一个"岩点",亮度 = 当天线路条数。
 * 列 = 周(周一起),行 = 星期。
 */
export default function Heatmap({ cells, showWeekdays = true, onPickDay, maxDistancePx = 34, interactive = true }: HeatmapProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 格子 44px 后 12 周放不进 375 宽,改成横向滚动:默认滚到最右边(最近的日子)
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [cells.length, interactive]);

  /** 手指坐标 → 最近的「有记录」格子的日期;太远则返回 null */
  const pickAt = (clientX: number, clientY: number): string | null => {
    const root = gridRef.current;
    if (!root) return null;
    let best: { date: string; d: number } | null = null;
    root.querySelectorAll<HTMLElement>('[data-date][data-has="1"]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
      if (!best || d < best.d) best = { date: el.dataset.date!, d };
    });
    const hit = best as { date: string; d: number } | null;
    return hit && hit.d <= maxDistancePx ? hit.date : null;
  };

  const onClick = (e: MouseEvent) => {
    if (!onPickDay) return;
    const date = pickAt(e.clientX, e.clientY);
    if (date) onPickDay(date);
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
      {/* 格子 44px 后 12 周超出屏宽:横向滑动看历史。
          星期标签放在滚动区外面,不跟着滚,也不会被裁掉。 */}
      <div className={styles.body}>
        {showWeekdays && (
          <div className={styles.weekdays} aria-hidden="true">
            {Array.from({ length: 7 }, (_, d) => (
              <span key={d} className={styles.weekday}>{d % 2 === 0 ? WD[d] : ''}</span>
            ))}
          </div>
        )}
        <div ref={scrollRef} className={`${styles.scroller} no-scrollbar`}>
          <div
            ref={gridRef}
            className={`${styles.grid} ${onPickDay ? styles.pickable : ''}`}
            onClick={onClick}
            style={{ gridTemplateColumns: `repeat(${weeks}, 44px)` }}
            role={onPickDay ? 'group' : 'img'}
            aria-label={`最近 ${weeks} 周的攀岩热力图,共 ${cells.reduce((n, c) => n + c.count, 0)} 条线路`}
          >
        {cells.map((c, i) => {
          const pos = offset + i;
          const week = Math.floor(pos / 7);
          const dow = pos % 7;
          return (
            <span
              key={c.date}
              className={`${styles.cell} ${c.date === today ? styles.today : ''}`}
              data-level={levelOf(c.count)}
              data-date={c.date}
              data-has={c.count > 0 ? '1' : '0'}
              {...(onPickDay && interactive && c.count > 0
                ? {
                    // 只有可点的格子才配 role/名字:纯 <span> 上的 aria-label 读屏不认(axe aria-prohibited-attr)。
                    // 没记录的日子不给名字 —— 网格本身有汇总标签,给 63 个空格子挨个起名只会更吵。
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': `${c.date} ${c.count} 条线路,查看这天`,
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPickDay(c.date);
                      }
                    },
                  }
                : { 'aria-hidden': true })}
              style={{ gridColumn: week + 1, gridRow: dow + 1 }}
              title={`${c.date} · ${c.count} 条`}
            />
          );
        })}
          </div>
        </div>
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span className={styles.legendLabel}>少</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={styles.cell} data-level={l} />
        ))}
        <span className={styles.legendLabel}>多</span>
      </div>
    </div>
  );
}
