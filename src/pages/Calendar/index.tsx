import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RouteSet } from '@/types';
import { useStore } from '@/store';
import { addMonths, currentYM, monthEn, splitYM, weekdayCn } from '@/lib/date';
import {
  activeMonths,
  effectiveTeardown,
  monthMarks,
  overlapFix,
  routeProgress,
  setProgress,
  suspectField,
  todayStr,
  wallStatus,
  type WallGroup,
} from '@/features/routes/logic';
import { BabyBanana, ClimberBanana } from '@/ui/BananaMascots';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import EmptyState from '@/ui/EmptyState';
import PageHeader from '@/ui/PageHeader';
import SectionHeader from '@/ui/SectionHeader';
import SegmentedControl from '@/ui/SegmentedControl';
import Sheet from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import { haptic } from '@/ui/haptic';
import { cx } from '@/ui/cx';
import { APPLE_SHEET_CLASS } from '@/features/log';
import MonthGrid from './MonthGrid';
import WallCard from './WallCard';
import SetSheet from './SetSheet';
import SetFormSheet from './SetFormSheet';
import s from './Calendar.module.css';

export default function CalendarPage() {
  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const updateRouteSet = useStore((st) => st.updateRouteSet);
  const navigate = useNavigate();
  const toast = useToast();

  const today = todayStr();
  const [ym, setYm] = useState(() => currentYM());
  const [day, setDay] = useState<string | null>(null);
  const [setId, setSetId] = useState<string | null>(null);
  const [form, setForm] = useState<{ editing: RouteSet | null; focus?: 'setDate' | 'teardownDate' | null } | null>(null);
  const [fixOverlap, setFixOverlap] = useState<WallGroup | null>(null);

  const marks = useMemo(() => monthMarks(ym, routeSets, sessions), [ym, routeSets, sessions]);
  const markByDate = useMemo(() => new Map(marks.map((m) => [m.date, m])), [marks]);
  const walls = useMemo(() => wallStatus(routeSets, today), [routeSets, today]);
  const progress = useMemo(() => routeProgress(sessions, routes), [sessions, routes]);
  const months = useMemo(() => activeMonths(routeSets, sessions), [routeSets, sessions]);

  const liveWalls = walls.filter((g) => g.current !== null);
  const deadWalls = walls.filter((g) => g.current === null);

  const cardData = (set: RouteSet) => {
    const mine = routes.filter((r) => r.routeSetId === set.id);
    const st = setProgress(set, routes, sessions);
    const done = progress.filter((p) => mine.some((r) => r.id === p.routeId) && (p.best === 'send' || p.best === 'flash'));
    const hardest = done.length > 0 ? Math.max(...done.map((p) => p.grade)) : null;
    return { stats: st, hardest };
  };

  const dayMark = day ? markByDate.get(day) : null;
  const daySessions = dayMark ? sessions.filter((x) => dayMark.sessionIds.includes(x.id)) : [];
  const monthLive = marks.some((m) => m.sets.length > 0 || m.teardowns.length > 0 || m.sessionIds.length > 0);
  const ink = { year: splitYM(ym).year, month: splitYM(ym).month };

  const openBatch = (set: RouteSet) => setSetId(set.id);

  return (
    <div className={s.page}>
      <button
        type="button"
        className={s.backPill}
        onClick={() => {
          haptic('light');
          if (window.history.length > 1) navigate(-1);
          else navigate('/sports');
        }}
      >
        ‹ 返回
      </button>

      <PageHeader
        leading={
          <span className={s.headerMascot} aria-hidden="true">
            <ClimberBanana size={40} />
          </span>
        }
        kicker="MIGO · 换线日历"
        title="换线日历"
        subtitle="记下每次换线日期与在墙完攀进度"
      />

      <SegmentedControl
        label="历史与换线日历"
        active="/calendar"
        className={s.seg}
        items={[
          { to: '/history', label: '历史' },
          { to: '/calendar', label: '换线日历' },
        ]}
      />

      {/* ---------- 月视图 ---------- */}
      <section className={s.calendar} aria-labelledby="cal-title">
        <div className={s.monthBar}>
          <button
            type="button"
            className={s.monthBtn}
            aria-label="上一个月"
            onClick={() => setYm(addMonths(ym, -1))}
          >
            ‹
          </button>
          <h2 id="cal-title" className={s.monthTitle}>
            <span className={s.monthEn}>{monthEn(ym)}</span>
            <span className={s.monthCn}>
              {ink.year} / {String(ink.month).padStart(2, '0')}
            </span>
          </h2>
          <button
            type="button"
            className={s.monthBtn}
            aria-label="下一个月"
            onClick={() => setYm(addMonths(ym, 1))}
          >
            ›
          </button>
        </div>

        {ym !== currentYM() && (
          <button type="button" className={s.backToday} onClick={() => setYm(currentYM())}>
            回到本月
          </button>
        )}

        <MonthGrid ym={ym} marks={marks} today={today} selectedDay={day} onPick={setDay} />

        <div className={s.legend} aria-label="图例">
          <span className={s.legendItem}><i className={s.lgSet} />上墙</span>
          <span className={s.legendItem}><i className={s.lgTear} />拆线</span>
          <span className={s.legendItem}><i className={s.lgClimb} />我去爬过</span>
          <span className={s.legendItem}><i className={s.lgToday} />今天</span>
        </div>

        {!monthLive && (
          <div className={s.monthEmptyBox}>
            <BabyBanana size={52} floating />
            <p className={s.monthEmpty}>
              这个月风平浪静 —— 墙没换，你也没去。{ym === currentYM() ? '要不要记第一批？' : ''}
            </p>
          </div>
        )}
      </section>

      {/* ---------- 墙上现在有什么 ---------- */}
      <section className={s.wallSection} aria-label="墙上现在有什么">
        <SectionHeader title="墙上现在有什么" meta={`${liveWalls.length} 面墙`} />

        {liveWalls.length === 0 ? (
          <EmptyState
            icon={<BabyBanana size={108} floating />}
            title="墙上还是空的"
            description="记下第一批换线，追踪每批还剩几条没完攀。"
            actionLabel="记第一批换线"
            onAction={() => setForm({ editing: null })}
          />
        ) : (
          <div className={s.cards}>
            {liveWalls.map((g) => {
              const batch = g.current!;
              const d = cardData(batch.set);
              return (
                <WallCard
                  key={g.key}
                  group={g}
                  today={today}
                  stats={d.stats}
                  hardest={d.hardest}
                  onOpen={openBatch}
                  onFixOverlap={() => setFixOverlap(g)}
                  onFixDate={(x) => setForm({ editing: x, focus: suspectField(x) })}
                />
              );
            })}
          </div>
        )}

        {liveWalls.length > 0 && (
          <Button variant="primary" size="lg" full onClick={() => setForm({ editing: null })}>
            ＋ 又换线了
          </Button>
        )}

        {deadWalls.length > 0 && (
          <details className={s.dead} open={deadWalls.some((g) => effectiveTeardown(g.batches[0].set).suspect)}>
            <summary className={s.deadSummary}>
              已经拆掉的 {deadWalls.length} 面墙
            </summary>
            <ul className={s.deadList}>
              {deadWalls.map((g) => {
                const batch = g.batches[0];
                const eff = effectiveTeardown(batch.set);
                return (
                  <li key={g.key} className={s.deadItem}>
                    <button type="button" className={s.deadRow} onClick={() => openBatch(batch.set)}>
                      <span className={s.deadWall}>{g.wall ?? '没写哪面墙'}</span>
                      <span className={s.deadGym}>{g.gym}</span>
                      <span className={s.deadDate}>{eff.date ?? batch.set.setDate} 拆</span>
                      <span className={s.deadArrow} aria-hidden="true">→</span>
                    </button>
                    {eff.suspect && (
                      <button
                        type="button"
                        className={s.deadFix}
                        onClick={() => setForm({ editing: batch.set, focus: suspectField(batch.set) })}
                      >
                        日期存疑 · 改
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </section>

      {/* ---------- 归档 ---------- */}
      <section className={s.archive} aria-label="换线历史">
        <SectionHeader title="换线归档" meta={`${routeSets.length} 批 · ${routes.length} 条`} />
        {months.length === 0 ? (
          <p className={s.archiveEmpty}>还没有任何换线记录。</p>
        ) : (
          <div className={s.monthChips}>
            {months.slice(0, 8).map((m) => (
              <button
                key={m}
                type="button"
                className={cx(s.monthChip, m === ym && s.monthChipOn)}
                aria-pressed={m === ym}
                onClick={() => setYm(m)}
              >
                {splitYM(m).year}/{String(splitYM(m).month).padStart(2, '0')}
              </button>
            ))}
          </div>
        )}
        <Link to="/history" className={s.archLink}>看攀岩历史 →</Link>
      </section>

      <p className={s.footnote}>换线数据只存这台设备 · 导出的备份里也有</p>

      {/* ---------- 某天详情 ---------- */}
      <Sheet
        open={day !== null}
        surface="paper"
        className={APPLE_SHEET_CLASS}
        onClose={() => setDay(null)}
        title={day ? `${Number(day.slice(5, 7))} 月 ${Number(day.slice(8, 10))} 日 · ${weekdayCn(day)}` : ''}
        subtitle={day ?? undefined}
      >
        <div className={s.dayBody}>
          {dayMark && dayMark.sets.length > 0 && (
            <div className={s.dayBlock}>
              <span className={s.dayLabel}>这天换线</span>
              {dayMark.sets.map((rs) => (
                <button
                  key={rs.id}
                  type="button"
                  className={s.dayRow}
                  onClick={() => { setDay(null); openBatch(rs); }}
                >
                  <span className={s.dayDotNeon} aria-hidden="true" />
                  <span className={s.dayMain}>{rs.gym} · {rs.wall ?? '没写哪面墙'}</span>
                  <span className={s.dayArrow} aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
          {dayMark && dayMark.teardowns.length > 0 && (
            <div className={s.dayBlock}>
              <span className={s.dayLabel}>这天拆线</span>
              {dayMark.teardowns.map((rs) => (
                <button
                  key={rs.id}
                  type="button"
                  className={s.dayRow}
                  onClick={() => { setDay(null); openBatch(rs); }}
                >
                  <span className={s.dayDotOrange} aria-hidden="true" />
                  <span className={s.dayMain}>{rs.gym} · {rs.wall ?? '没写哪面墙'}</span>
                  <span className={s.dayArrow} aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
          {daySessions.length > 0 && (
            <div className={s.dayBlock}>
              <span className={s.dayLabel}>这天我去爬了</span>
              {daySessions.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className={s.dayRow}
                  onClick={() => { setDay(null); navigate(`/session/${x.id}`); }}
                >
                  <span className={s.dayDotPaper} aria-hidden="true" />
                  <span className={s.dayMain}>
                    {x.gym ?? '没写岩馆'} · {x.climbs.length} 条
                  </span>
                  <span className={s.dayArrow} aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
          {(!dayMark || (dayMark.sets.length === 0 && dayMark.teardowns.length === 0)) && daySessions.length === 0 && (
            <p className={s.dayEmpty}>这天没记什么。</p>
          )}
        </div>
      </Sheet>

      {/* ---------- 批次详情 ---------- */}
      <SetSheet
        setId={setId}
        today={today}
        onClose={() => setSetId(null)}
        onEdit={(x) => { setSetId(null); setForm({ editing: x }); }}
        onFixDate={(x) => { setSetId(null); setForm({ editing: x, focus: suspectField(x) }); }}
        onDeleted={() => setSetId(null)}
      />

      {/* ---------- 新增 / 编辑 ---------- */}
      <SetFormSheet
        open={form !== null}
        editing={form?.editing ?? null}
        focusField={form?.focus ?? null}
        onClose={() => setForm(null)}
        onSaved={(x) => {
          setForm(null);
          if (!form?.editing) setSetId(x.id);
        }}
      />

      {/* ---------- 同一面墙多批都挂着:二次确认后统一标拆线 ---------- */}
      <ConfirmDialog
        open={fixOverlap !== null}
        title={`把 ${fixOverlap ? fixOverlap.onWall.length - 1 : 0} 批旧的标成已拆?`}
        message={
          fixOverlap ? (
            <>
              这些批次的拆线日会改成新一批上墙的前一天:
              <br />
              {(overlapFix(fixOverlap) ?? []).map((f) => (
                <span key={f.set.id}>
                  {f.set.wall ?? f.set.gym} · {f.set.setDate} 那批 → 拆线 {f.teardownDate}
                  <br />
                </span>
              ))}
              线路和攀爬记录都不动,只是不再算「还在墙上」。
            </>
          ) : ''
        }
        confirmText="标成已拆"
        onCancel={() => setFixOverlap(null)}
        onConfirm={() => {
          const plan = fixOverlap ? overlapFix(fixOverlap) : null;
          if (plan) {
            for (const f of plan) updateRouteSet(f.set.id, { teardownDate: f.teardownDate });
            toast(`改了 ${plan.length} 批的拆线日期`, { tone: 'orange' });
          }
          setFixOverlap(null);
        }}
      />
    </div>
  );
}
