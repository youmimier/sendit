import { useEffect, useMemo, useState } from 'react';
import type { Grade, HoldColor, Route, RouteSet } from '@/types';
import { useStore } from '@/store';
import { GRADES, gradeColor, gradeLabel, gradeTextColor } from '@/lib/grades';
import { RESULT_LABEL, daysBetween, effectiveTeardown, routeProgress, setProgress } from '@/features/routes/logic';
import { HOLD_COLORS, holdColorClass } from '@/features/routes/colors';
import Sheet from '@/ui/Sheet';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import GradeBadge from '@/ui/GradeBadge';

import { useToast } from '@/ui/Toast';
import { cx } from '@/ui/cx';
import s from './SetSheet.module.css';

export interface SetSheetProps {
  setId: string | null;
  today: string;
  onClose: () => void;
  onEdit: (set: RouteSet) => void;
  /** 日期存疑:打开表单修正 */
  onFixDate: (set: RouteSet) => void;
  onDeleted: () => void;
}

/**
 * 批次详情:线路清单 + 快速加线路 + 标记拆线 / 删除。
 * 数据直接读写 store(store 已处理级联),页面只负责开关。
 */
export default function SetSheet({ setId, today, onClose, onEdit, onFixDate, onDeleted }: SetSheetProps) {
  const routeSets = useStore((st) => st.routeSets);
  const allRoutes = useStore((st) => st.routes);
  const sessions = useStore((st) => st.sessions);
  const addRoute = useStore((st) => st.addRoute);
  const removeRoute = useStore((st) => st.removeRoute);
  const updateRouteSet = useStore((st) => st.updateRouteSet);
  const removeRouteSet = useStore((st) => st.removeRouteSet);
  const toast = useToast();

  const set = routeSets.find((x) => x.id === setId) ?? null;

  const [grade, setGrade] = useState<Grade>(3);
  const [color, setColor] = useState<HoldColor | null>(null);
  const [label, setLabel] = useState('');
  const [askDeleteSet, setAskDeleteSet] = useState(false);
  const [askDeleteRoute, setAskDeleteRoute] = useState<Route | null>(null);

  const routes = useMemo(
    () => allRoutes.filter((r) => r.routeSetId === setId),
    [allRoutes, setId],
  );

  // 换批次时把表单重置成「沿用难度、清空颜色」
  useEffect(() => {
    if (!set) return;
    setLabel('');
    setColor(null);
    const mine = allRoutes.filter((r) => r.routeSetId === set.id);
    setGrade(mine.length > 0 ? mine[mine.length - 1].grade : 3);
    // 只跟 setId 走:每加一条都把难度/颜色重置的话,就没法连着加了
  }, [setId]);

  const progress = useMemo(() => routeProgress(sessions, routes), [sessions, routes]);
  const stat = set ? setProgress(set, allRoutes, sessions) : { total: 0, sent: 0, flashed: 0, touched: 0, attempts: 0 };
  const byGrade = useMemo(() => [...progress].sort((a, b) => b.grade - a.grade || a.label.localeCompare(b.label)), [progress]);
  const eff = set ? effectiveTeardown(set) : { date: undefined, suspect: false };
  const live = eff.date === undefined;

  if (!set) return null;

  const nextLabel = label.trim() || `#${routes.length + 1}`;

  const doAdd = () => {
    const r = addRoute({ routeSetId: set.id, label: nextLabel, grade, holdColor: color ?? undefined });
    setLabel('');
    toast(`加了 ${gradeLabel(grade)} · ${nextLabel}`, { tone: 'neon' });
    return r;
  };

  return (
    <>
      <Sheet
        open={setId !== null}
        onClose={onClose}
        title={
          <span className={s.title}>
            {set.wall ?? '没写哪面墙'}
            <span className={s.titleGym}>{set.gym}</span>
          </span>
        }
        subtitle={
          <span className={s.sub}>
            {set.setDate} 上墙 · {live ? `已经 ${Math.max(0, daysBetween(set.setDate, today))} 天` : `${eff.date} 拆线`}
            {eff.suspect ? ' · 日期存疑' : ''}
          </span>
        }
        footer={
          <div className={s.footer}>
            <Button variant="ghost" onClick={() => onEdit(set)}>编辑这批</Button>
            <Button variant="ghost" onClick={() => setAskDeleteSet(true)}>删掉</Button>
          </div>
        }
      >
        <div className={s.summary}>
          <span className={s.sumItem}><b>{stat.total}</b>条</span>
          <span className={s.sumItem}><b>{stat.sent}</b>完攀</span>
          <span className={s.sumItem}><b>{stat.flashed}</b>FLASH</span>
          <span className={s.sumItem}><b>{stat.touched}</b>爬过</span>
        </div>

        {set.note && <p className={s.note}>「{set.note}」</p>}

        {eff.suspect && (
          <div className={s.suspect}>
            <p className={s.suspectText}>
              <span aria-hidden="true">⚠</span> {eff.note ?? '这批的日期对不上,先按最保守的方式显示。'}
            </p>
            <button type="button" className={s.suspectBtn} onClick={() => onFixDate(set)}>
              修正日期
            </button>
          </div>
        )}

        <Button
          variant={live ? 'orange' : 'ghost'}
          full
          onClick={() => {
            updateRouteSet(set.id, { teardownDate: live ? today : undefined });
            toast(live ? '标记为已拆线 · 线路和攀爬记录都保留' : '又把这条线挂回去了', { tone: live ? 'orange' : 'neon' });
          }}
        >
          {live ? '这面墙拆了,标记拆线' : '标错了,这条线还挂着'}
        </Button>

        {/* 快速加线路:难度沿用上一条,连着加 */}
        <section className={s.adder} aria-label="加线路">
          <div className={s.adderHead}>
            <span className={s.adderTitle}>加线路</span>
            <span className={s.adderHint}>难度默认沿用上一条</span>
          </div>
          <div className={s.grades} role="group" aria-label="难度">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                className={cx(s.grade, grade === g && s.gradeOn)}
                style={grade === g ? { background: gradeColor(g), color: gradeTextColor(g) } : undefined}
                aria-pressed={grade === g}
                onClick={() => setGrade(g)}
              >
                {gradeLabel(g)}
              </button>
            ))}
          </div>
          <div className={s.colors} role="group" aria-label="岩点颜色">
            {HOLD_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className={cx(s.color, color === c.key && s.colorOn)}
                aria-pressed={color === c.key}
                aria-label={c.label}
                onClick={() => setColor(color === c.key ? null : c.key)}
              >
                <span className={cx(s.colorDot, holdColorClass(c.key))} />
              </button>
            ))}
          </div>
          <div className={s.addRow}>
            <input
              className={s.labelInput}
              value={label}
              maxLength={16}
              placeholder={nextLabel}
              aria-label="线路编号"
              onChange={(e) => setLabel(e.target.value)}
            />
            <Button variant="neon" onClick={doAdd}>加一条</Button>
          </div>
        </section>

        <ul className={s.list}>
          {byGrade.length === 0 && (
            <li className={s.empty}>
              这批一条线都没登记。上面点个难度,「加一条」,连着点就是连着加。
            </li>
          )}
          {byGrade.map((p) => (
            <li key={p.routeId} className={s.row}>
              <GradeBadge grade={p.grade} size="sm" flat />
              <span className={s.rowLabel}>{p.label}</span>
              {p.holdColor && <span className={cx(s.dot, holdColorClass(p.holdColor))} aria-hidden="true" />}
              <span className={cx(s.best, p.best === 'flash' && s.bestFlash, p.best === null && s.bestNone)}>
                {p.best === null ? '没爬过' : RESULT_LABEL[p.best]}
              </span>
              <span className={s.times}>{p.times > 0 ? `${p.times} 次` : '—'}</span>
              <button
                type="button"
                className={s.del}
                aria-label={`删掉 ${p.label}`}
                onClick={() => setAskDeleteRoute(routes.find((r) => r.id === p.routeId) ?? null)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <ConfirmDialog
        open={askDeleteSet}
        danger
        title={`删掉「${set.wall ?? set.gym} ${set.setDate}」这一批?`}
        message={`${stat.total} 条线路会一起删掉,爬过的记录保留(只是不再挂线路)。删了就找不回来。`}
        confirmText="连线路一起删"
        onCancel={() => setAskDeleteSet(false)}
        onConfirm={() => {
          removeRouteSet(set.id);
          setAskDeleteSet(false);
          toast('批次已删 · 攀爬记录还在', { tone: 'orange' });
          onDeleted();
        }}
      />

      <ConfirmDialog
        open={askDeleteRoute !== null}
        danger
        title={`删掉线路「${askDeleteRoute?.label ?? ''}」?`}
        message="爬过的记录会保留,只是不再挂在这条线路上。"
        confirmText="删掉这条线"
        onCancel={() => setAskDeleteRoute(null)}
        onConfirm={() => {
          if (askDeleteRoute) removeRoute(askDeleteRoute.id);
          setAskDeleteRoute(null);
        }}
      />
    </>
  );
}
