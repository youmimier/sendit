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
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sheet from '@/ui/Sheet';
import Sticker from '@/ui/Sticker';
import TornEdge from '@/ui/TornEdge';
import { useToast } from '@/ui/Toast';
import TabBar from '@/ui/TabBar';
import { cx } from '@/ui/cx';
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
  /** 同一面墙多批都挂着 → 待确认的修正方案 */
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
      <header className={s.hero}>
        <span className={s.kicker}>ROUTE SETTING / 换线</span>
        <h1 className={s.title}>
          换线
          <Sticker tone="neon" rotate={-7} size="sm" className={s.heroSticker}>墙不会等人</Sticker>
        </h1>
        <p className={s.sub}>
          记下每面墙什么时候换线、这批线还在不在。爬过的线,拆了也留着。
        </p>
      </header>

      <TabBar label="记录与日历" active="/calendar" items={[{ to: '/history', label: '记录' }, { to: '/calendar', label: '日历' }]} />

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

        <MonthGrid ym={ym} marks={marks} today={today} onPick={setDay} />

        <div className={s.legend} aria-label="图例">
          <span className={s.legendItem}><i className={s.lgSet} />上墙</span>
          <span className={s.legendItem}><i className={s.lgTear} />拆线</span>
          <span className={s.legendItem}><i className={s.lgClimb} />我去爬过</span>
          <span className={s.legendItem}><i className={s.lgFuture} />还没到</span>
        </div>

        {!monthLive && (
          <p className={s.monthEmpty}>
            这个月风平浪静 —— 墙没换,你也没去。{ym === currentYM() ? '要不要记第一批?' : ''}
          </p>
        )}
      </section>

      {/* ---------- 墙上现在有什么 ---------- */}
      <section className={s.wallSection} aria-labelledby="wall-title">
        <div className={s.sectionHead}>
          <div>
            <span className={s.sectionKicker}>ON THE WALL</span>
            <h2 id="wall-title" className={s.h2}>墙上现在有什么</h2>
          </div>
          <span className={s.sectionMeta}>{liveWalls.length} 面墙</span>
        </div>

        {liveWalls.length === 0 ? (
          <div className={s.wallEmpty}>
            <p className={s.emptyTitle}>墙上还是空的。</p>
            <p className={s.emptyText}>
              记下第一批换线,以后爬到一条线就能对上它是哪一批的 —— 也能看见这批还剩几条没上。
            </p>
            <Button variant="neon" size="lg" shadow="blue" onClick={() => setForm({ editing: null })}>
              记第一批换线
            </Button>
          </div>
        ) : (
          <div className={s.cards}>
            {liveWalls.map((g, i) => {
              const batch = g.current!;
              const d = cardData(batch.set);
              return (
                <WallCard
                  key={g.key}
                  group={g}
                  today={today}
                  stats={d.stats}
                  hardest={d.hardest}
                  rotate={[-1.2, 0.8, -0.6, 1.1][i % 4]}
                  onOpen={openBatch}
                  onFixOverlap={() => setFixOverlap(g)}
                  onFixDate={(x) => setForm({ editing: x, focus: suspectField(x) })}
                />
              );
            })}
          </div>
        )}

        {liveWalls.length > 0 && (
          <Button variant="neon" size="lg" full shadow="blue" onClick={() => setForm({ editing: null })}>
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

      {/* ---------- 归档 / 入口 ---------- */}
      <TornEdge edge="top" color="var(--c-paper)" height={16} />
      <section className={s.archive} aria-label="换线历史">
        <div className={s.archiveHead}>
          <span className={s.sectionKicker}>ARCHIVE</span>
          <span className={s.archiveCount}>{routeSets.length} 批 · {routes.length} 条线路</span>
        </div>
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
          {dayMark && dayMark.sets.length === 0 && dayMark.teardowns.length === 0 && daySessions.length === 0 && (
            <p className={s.dayEmpty}>这天什么都没有。</p>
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
