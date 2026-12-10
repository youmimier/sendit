import { useMemo, useState } from 'react';
import type { Grade, HoldColor } from '@/types';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { RESULT_LABEL, availableRoutes, routeProgress, todayStr } from './logic';
import { HOLD_COLORS, holdColorClass, holdColorStyle } from './colors';
import GradeBadge from '@/ui/GradeBadge';
import { cx } from '@/ui/cx';
import { haptic } from '@/ui/haptic';
import s from './RoutePicker.module.css';

export interface RoutePickerProps {
  /** 当前岩馆;留空 = 所有岩馆 */
  gym?: string;
  /** 已选线路 id */
  value?: string | null;
  /** 选中线路;传 null = 不挂线路 */
  onPick: (routeId: string | null) => void;
  /** 测试用:固定「今天」 */
  today?: string;
}

/**
 * 记录流用的线路选择器。
 * 只列「还在墙上」的线路,按难度 / 颜色筛选。数据自己从 store 读,props 保持极简。
 */
export default function RoutePicker({ gym, value, onPick, today }: RoutePickerProps) {
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const sessions = useStore((st) => st.sessions);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [color, setColor] = useState<HoldColor | null>(null);

  const all = useMemo(() => availableRoutes(routeSets, routes, today ?? todayStr()), [routeSets, routes, today]);
  const scoped = useMemo(
    () => (gym ? all.filter((x) => x.set.gym === gym) : all),
    [all, gym],
  );
  const progress = useMemo(() => {
    const map = new Map(routeProgress(sessions, scoped.map((x) => x.route)).map((p) => [p.routeId, p]));
    return map;
  }, [sessions, scoped]);

  const grades = useMemo(
    () => [...new Set(scoped.map((x) => x.route.grade))].sort((a, b) => a - b),
    [scoped],
  );
  const colors = useMemo(
    () => HOLD_COLORS.filter((c) => scoped.some((x) => x.route.holdColor === c.key)),
    [scoped],
  );

  const list = useMemo(
    () =>
      scoped.filter(
        (x) => (grade === null || x.route.grade === grade) && (color === null || x.route.holdColor === color),
      ),
    [scoped, grade, color],
  );

  if (all.length === 0) {
    return (
      <p className={s.empty}>
        墙上还没登记线路。等你去「换线日历」记一批，这里就能选了。
      </p>
    );
  }

  return (
    <div className={s.wrap}>
      {grades.length > 1 && (
        <div className={s.filters} role="group" aria-label="按难度筛选">
          <button
            type="button"
            className={cx(s.grade, grade === null && s.gradeAll)}
            aria-pressed={grade === null}
            onClick={() => {
              haptic('light');
              setGrade(null);
            }}
          >
            全部
          </button>
          {grades.map((g) => (
            <button
              key={g}
              type="button"
              className={cx(s.grade, grade === g && s.gradeOn)}
              aria-pressed={grade === g}
              onClick={() => {
                haptic('light');
                setGrade(grade === g ? null : g);
              }}
            >
              {gradeLabel(g)}
            </button>
          ))}
        </div>
      )}

      {colors.length > 1 && (
        <div className={s.filters} role="group" aria-label="按颜色筛选">
          {colors.map((c) => (
            <button
              key={c.key}
              type="button"
              className={cx(s.colorBtn, color === c.key && s.colorOn)}
              aria-pressed={color === c.key}
              aria-label={`${c.label}色`}
              onClick={() => {
                haptic('light');
                setColor(color === c.key ? null : c.key);
              }}
            >
              <span className={cx(s.dot, holdColorClass(c.key))} style={holdColorStyle(c.key)} />
            </button>
          ))}
        </div>
      )}

      <ul className={s.list}>
        {list.length === 0 && <li className={s.none}>这个筛选下没有线 —— 换个难度看看。</li>}
        {list.map(({ route, set }) => {
          const p = progress.get(route.id);
          const on = value === route.id;
          return (
            <li key={route.id}>
              <button
                type="button"
                className={cx(s.row, on && s.rowOn)}
                aria-pressed={on}
                onClick={() => {
                  haptic('light');
                  onPick(on ? null : route.id);
                }}
              >
                <GradeBadge grade={route.grade} size="sm" flat />
                <span className={s.label}>{route.label}</span>
                {route.holdColor && (
                  <span
                    className={cx(s.dot, holdColorClass(route.holdColor))}
                    style={holdColorStyle(route.holdColor)}
                    aria-hidden="true"
                  />
                )}
                <span className={s.setName}>{set.wall ?? set.gym}</span>
                <span className={cx(s.best, p?.best === 'flash' && s.bestFlash, !p?.best && s.bestNone)}>
                  {p?.best ? RESULT_LABEL[p.best] : '没爬过'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {value && (
        <button
          type="button"
          className={s.clear}
          onClick={() => {
            haptic('light');
            onPick(null);
          }}
        >
          不挂线路了
        </button>
      )}
    </div>
  );
}
