import { useMemo } from 'react';
import type { DayMark } from '@/features/routes/logic';
import { monthGrid } from '@/features/routes/logic';
import HoldIcon from '@/ui/HoldIcon';
import { cx } from '@/ui/cx';
import s from './MonthGrid.module.css';

const WD = ['一', '二', '三', '四', '五', '六', '日'];

export interface MonthGridProps {
  ym: string;
  marks: DayMark[];
  today: string;
  onPick: (date: string) => void;
}

/** 月视图:格子是岩点。荧光点 = 上墙,橙点带斜杠 = 拆线,白块 = 我去爬过。 */
export default function MonthGrid({ ym, marks, today, onPick }: MonthGridProps) {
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
          const future = date > today;

          const label = [
            `${date}`,
            hasSet ? `上墙 ${m!.sets.length} 批` : '',
            hasTeardown ? `拆线 ${m!.teardowns.length} 批` : '',
            climbed ? `去了 ${m!.sessionIds.length} 次 · ${m!.climbs} 条` : '',
          ].filter(Boolean).join(',');

          const inner = (
            <>
              {(hasSet || hasTeardown) && (
                <HoldIcon
                  shape="round"
                  size={36}
                  color={hasTeardown ? 'var(--c-orange)' : 'var(--c-neon)'}
                  className={s.hold}
                />
              )}
              {climbed && <span className={s.paper} aria-hidden="true" />}
              <span className={s.num}>{day}</span>
              {hasTeardown && (
                <svg className={s.x} viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                  <path d="M1.6 1.6 8.4 8.4M8.4 1.6 1.6 8.4" stroke="var(--c-black)" strokeWidth="2.2" strokeLinecap="square" />
                </svg>
              )}
              {climbed && m!.climbs > 0 && (
                <span className={s.count} aria-hidden="true">{m!.climbs}</span>
              )}
            </>
          );

          const cls = cx(
            s.cell,
            climbed && s.climbed,
            isToday && s.today,
            future && s.future,
            interactive && s.live,
          );

          return interactive ? (
            <button
              key={date}
              type="button"
              className={cls}
              onClick={() => onPick(date)}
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
