import { useMemo } from 'react';
import type { DayMark } from '@/features/routes/logic';
import { monthGrid } from '@/features/routes/logic';
import { cx } from '@/ui/cx';
import { haptic } from '@/ui/haptic';
import s from './MonthGrid.module.css';

const WD = ['一', '二', '三', '四', '五', '六', '日'];

export interface MonthGridProps {
  ym: string;
  marks: DayMark[];
  today: string;
  selectedDay?: string | null;
  onPick: (date: string) => void;
}

/** 苹果日历风格明亮月网格：有换线带大香蕉金圆点，攀爬日柔黄底，选中态饱满香蕉金圆圈。 */
export default function MonthGrid({ ym, marks, today, selectedDay, onPick }: MonthGridProps) {
  const byDate = useMemo(() => new Map(marks.map((m) => [m.date, m])), [marks]);
  const cells = useMemo(() => monthGrid(ym), [ym]);

  return (
    <div className={s.wrap}>
      <div className={s.weekdays} aria-hidden="true">
        {WD.map((w) => (
          <span key={w} className={s.wd}>{w}</span>
        ))}
      </div>
      <div className={s.grid} role="group" aria-label={`${ym} 的换线与攀岩`}>
        {cells.map((date, i) => {
          if (!date) return <span key={`b${i}`} className={s.blank} aria-hidden="true" />;
          const m = byDate.get(date);
          const day = Number(date.slice(8, 10));
          const hasSet = !!m && m.sets.length > 0;
          const hasTeardown = !!m && m.teardowns.length > 0;
          const climbed = !!m && m.sessionIds.length > 0;
          const interactive = hasSet || hasTeardown || climbed;
          const isToday = date === today;
          const isSelected = selectedDay === date;
          const future = date > today;

          const label = [
            `${day} 日,${date}`,
            hasSet ? `上墙 ${m!.sets.length} 批` : '',
            hasTeardown ? `拆线 ${m!.teardowns.length} 批` : '',
            climbed ? `去了 ${m!.sessionIds.length} 次 · ${m!.climbs} 条` : '',
          ].filter(Boolean).join(',');

          const inner = (
            <>
              <span className={s.num}>{day}</span>
              <span className={s.dots} aria-hidden="true">
                {hasSet && <span className={s.dotSet} />}
                {hasTeardown && <span className={s.dotTear} />}
              </span>
              {climbed && m!.climbs > 0 && (
                <span className={s.count} aria-hidden="true" data-count={m!.climbs} />
              )}
            </>
          );

          const cls = cx(
            s.cell,
            climbed && s.climbed,
            isToday && s.today,
            isSelected && s.selected,
            future && s.future,
            interactive && s.live,
          );

          return interactive ? (
            <button
              key={date}
              type="button"
              className={cls}
              aria-pressed={isSelected}
              onClick={() => {
                haptic('light');
                onPick(date);
              }}
              aria-label={label}
            >
              {inner}
            </button>
          ) : (
            <span key={date} className={cls} role="img" aria-label={label}>
              {inner}
            </span>
          );
        })}
      </div>
    </div>
  );
}
