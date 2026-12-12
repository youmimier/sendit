import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { addMonths, currentYM, splitYM, weekdayCn } from '@/lib/date';
import {
  getLiteSport,
  useLiteMultiSportActivities,
  type LiteSportId,
} from '@/sports/summaryLite';
import {
  buildScheduleMonthGrid,
  checkDueReminders,
  downloadScheduleIcs,
  formatLocalDateStr,
  formatReminderLead,
  formatRepeatSummary,
  pickNextUpcomingPlan,
  useScheduleStore,
  type NewWorkoutPlanInput,
  type WorkoutPlan,
} from '@/sports/schedule';
import { Card, SportMascot, StickyGlassBar, haptic, useToast } from '@/ui';
import { ScheduleFormSheet } from './ScheduleFormSheet';
import { WatchReminderSheet } from './WatchReminderSheet';
import s from './Schedule.module.css';

const WEEK_HEADER = ['一', '二', '三', '四', '五', '六', '日'] as const;

const BackIcon = (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
    <path
      d="M10 3.5L5.5 8L10 12.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const BellIcon = (
  <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
    <path
      d="M10 3a4.5 4.5 0 0 0-4.5 4.5v2.3c0 .8-.3 1.5-.8 2.1l-.7.8h12l-.7-.8a3.1 3.1 0 0 1-.8-2.1V7.5A4.5 4.5 0 0 0 10 3Z"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M8.2 15.5a1.8 1.8 0 0 0 3.6 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

function shortDateTitle(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日 · ${weekdayCn(dateStr)}`;
}

export default function SchedulePage() {
  const navigate = useNavigate();
  const toast = useToast();

  const climbingSessions = useStore((st) => st.sessions);
  const extraActivities = useLiteMultiSportActivities();

  const plans = useScheduleStore((st) => st.plans);
  const addPlan = useScheduleStore((st) => st.addPlan);
  const updatePlan = useScheduleStore((st) => st.updatePlan);
  const removePlan = useScheduleStore((st) => st.removePlan);
  const toggleCompleteDate = useScheduleStore((st) => st.toggleCompleteDate);
  const loadSamplePlans = useScheduleStore((st) => st.loadSamplePlans);

  const todayStr = useMemo(() => formatLocalDateStr(new Date()), []);
  const [ym, setYm] = useState(() => currentYM());
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const [watchSheetOpen, setWatchSheetOpen] = useState(false);

  // 打开日程页时检查是否有到点提醒
  useEffect(() => {
    void checkDueReminders(plans);
    const id = window.setInterval(() => {
      void checkDueReminders(plans);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [plans]);

  // 聚合已完成运动的日期索引（攀岩 + 5 项扩展运动）
  const doneByDate = useMemo(() => {
    const map = new Map<string, Set<LiteSportId>>();
    const mark = (date: string, sp: LiteSportId) => {
      const set = map.get(date);
      if (set) set.add(sp);
      else map.set(date, new Set([sp]));
    };
    for (const cs of climbingSessions) mark(cs.date, 'climbing');
    for (const ex of extraActivities) mark(ex.date, ex.sport);
    const out = new Map<string, LiteSportId[]>();
    map.forEach((set, k) => out.set(k, Array.from(set)));
    return out;
  }, [climbingSessions, extraActivities]);

  const monthCells = useMemo(
    () => buildScheduleMonthGrid(ym, plans, doneByDate, todayStr),
    [ym, plans, doneByDate, todayStr],
  );

  const selectedCell = useMemo(
    () => monthCells.find((c) => c.date === selectedDate) ?? null,
    [monthCells, selectedDate],
  );

  const nextUpcoming = useMemo(() => pickNextUpcomingPlan(plans), [plans]);
  const ymParts = splitYM(ym);

  const handleBack = () => {
    haptic('light');
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  const openCreateForDate = (d: string) => {
    haptic('light');
    setSelectedDate(d);
    setEditingPlan(null);
    setFormOpen(true);
  };

  const openEdit = (plan: WorkoutPlan) => {
    haptic('light');
    setEditingPlan(plan);
    setFormOpen(true);
  };

  const handleSavePlan = (input: NewWorkoutPlanInput, exportIcsNow: boolean) => {
    let saved: WorkoutPlan;
    if (editingPlan) {
      updatePlan(editingPlan.id, input);
      saved = { ...editingPlan, ...input };
      toast('日程已更新', { tone: 'paper' });
    } else {
      saved = addPlan(input);
      setSelectedDate(saved.date);
      setYm(saved.date.slice(0, 7));
      toast('已加入运动日程表', { tone: 'flash' });
    }
    setFormOpen(false);
    setEditingPlan(null);

    if (exportIcsNow) {
      const ok = downloadScheduleIcs([saved], `migo-${saved.sport}-${saved.date}.ics`);
      if (ok) toast('已导出 .ics，添加到系统日历即可同步手表提醒', { tone: 'paper' });
    }
  };

  const handleExportSingle = (plan: WorkoutPlan) => {
    haptic('medium');
    const ok = downloadScheduleIcs([plan], `migo-${plan.sport}-${plan.date}.ics`);
    toast(
      ok ? '已生成手表日程 (.ics)，打开添加到系统日历即可同步提醒' : '当前环境不支持导出',
      { tone: ok ? 'flash' : 'neutral' },
    );
  };

  const handleExportAll = () => {
    haptic('medium');
    if (plans.length === 0) {
      toast('还没有可同步的日程，先添加一条运动计划吧', { tone: 'neutral' });
      return;
    }
    const ok = downloadScheduleIcs(plans, 'migo-workout-schedule.ics');
    toast(
      ok ? `已导出全部 ${plans.length} 条运动日程 (.ics) 至系统日历` : '当前环境不支持导出',
      { tone: ok ? 'flash' : 'neutral' },
    );
  };

  const launchSportWorkout = (sport: LiteSportId) => {
    haptic('medium');
    if (sport === 'climbing') {
      navigate('/log');
    } else {
      navigate(`/sports?focus=${sport}&record=1`);
    }
  };

  return (
    <div className={s.page}>
      <StickyGlassBar
        title="运动日程表"
        leading={<SportMascot sport={nextUpcoming?.plan.sport ?? 'running'} size={24} />}
        trailing={
          <button
            type="button"
            className={s.stickyAddBtn}
            onClick={() => openCreateForDate(selectedDate)}
          >
            + 添加
          </button>
        }
      />

      {/* ---------- 顶栏 ---------- */}
      <header className={s.header}>
        <div className={s.topRow}>
          <button type="button" className={s.backBtn} onClick={handleBack}>
            {BackIcon}
            <span>返回</span>
          </button>
          <button
            type="button"
            className={s.addTopBtn}
            onClick={() => openCreateForDate(selectedDate)}
          >
            + 添加日程
          </button>
        </div>
        <h1 className={s.title}>运动日程表</h1>
        <p className={s.subtitle}>排好每周训练时间，一键同步至手表准点提醒</p>
      </header>

      {/* ---------- 手表提醒总控黑金卡 ---------- */}
      <section className={s.watchHero} aria-label="手表运动提醒概览">
        <div className={s.watchHeroTop}>
          <div className={s.watchHeroCopy}>
            <span className={s.watchKicker}>WATCH REMINDER · 日历同步</span>
            {nextUpcoming ? (
              <>
                <h2 className={s.watchTitle}>
                  下一场：{getLiteSport(nextUpcoming.plan.sport).name} · {nextUpcoming.plan.time}
                </h2>
                <p className={s.watchSub}>
                  {nextUpcoming.isToday
                    ? '今天'
                    : nextUpcoming.isTomorrow
                      ? '明天'
                      : shortDateTitle(nextUpcoming.date)}
                  {' · '}
                  {nextUpcoming.plan.watchReminder
                    ? `手表${formatReminderLead(nextUpcoming.plan.remindLeadMin)}`
                    : '未开启手表提醒'}
                </p>
              </>
            ) : (
              <>
                <h2 className={s.watchTitle}>暂未安排待办运动</h2>
                <p className={s.watchSub}>
                  排好本周训练时间后，可一键导入系统日历并镜像到手表震动提醒
                </p>
              </>
            )}
          </div>
          <div className={s.watchHeroMascot} aria-hidden="true">
            <SportMascot sport={nextUpcoming?.plan.sport ?? 'running'} size={62} floating />
          </div>
        </div>

        <div className={s.watchHeroBtns}>
          <button
            type="button"
            className={s.watchPrimaryBtn}
            onClick={handleExportAll}
          >
            {BellIcon}
            <span>同步到手表 (.ics)</span>
          </button>
          <button
            type="button"
            className={s.watchGhostBtn}
            onClick={() => {
              haptic('light');
              setWatchSheetOpen(true);
            }}
          >
            提醒设置与测试
          </button>
        </div>
      </section>

      {/* ---------- 月视图日期表 ---------- */}
      <section className={s.calendarCard} aria-label="月视图运动日历">
        <div className={s.monthBar}>
          <button
            type="button"
            className={s.monthNavBtn}
            aria-label="上个月"
            onClick={() => {
              haptic('light');
              setYm((cur) => addMonths(cur, -1));
            }}
          >
            ‹
          </button>
          <div className={s.monthCenter}>
            <strong className={s.monthTitle}>
              {ymParts.year} 年 {ymParts.month} 月
            </strong>
            {ym !== currentYM() && (
              <button
                type="button"
                className={s.todayPill}
                onClick={() => {
                  haptic('light');
                  setYm(currentYM());
                  setSelectedDate(todayStr);
                }}
              >
                回今天
              </button>
            )}
          </div>
          <button
            type="button"
            className={s.monthNavBtn}
            aria-label="下个月"
            onClick={() => {
              haptic('light');
              setYm((cur) => addMonths(cur, 1));
            }}
          >
            ›
          </button>
        </div>

        <div className={s.weekHeader} aria-hidden="true">
          {WEEK_HEADER.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className={s.monthGrid} role="grid" aria-label="运动日期表">
          {monthCells.map((cell) => {
            const isSelected = cell.date === selectedDate;
            return (
              <button
                key={cell.date}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-label={`${cell.date}${cell.plans.length > 0 ? `，${cell.plans.length} 项计划` : ''}${cell.doneSports.length > 0 ? `，已完成 ${cell.doneSports.length} 项` : ''}`}
                className={`${s.dayCell} ${!cell.inMonth ? s.dayCellMuted : ''} ${cell.isToday ? s.dayCellToday : ''} ${isSelected ? s.dayCellSelected : ''}`}
                onClick={() => {
                  haptic('light');
                  setSelectedDate(cell.date);
                  if (!cell.inMonth) setYm(cell.date.slice(0, 7));
                }}
              >
                <span className={s.dayNum}>{cell.dayNum}</span>
                <span className={s.dayMarkers}>
                  {cell.doneSports.slice(0, 2).map((sp) => (
                    <span
                      key={`done-${sp}`}
                      className={s.dotDone}
                      style={{ background: getLiteSport(sp).accent }}
                    />
                  ))}
                  {cell.plans.slice(0, 2).map((pl) => {
                    const done = pl.completedDates.includes(cell.date);
                    const color = getLiteSport(pl.sport).accent;
                    return (
                      <span
                        key={`plan-${pl.id}`}
                        className={done ? s.dotDone : s.dotPlan}
                        style={done ? { background: color } : { borderColor: color }}
                      />
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>

        <div className={s.legend} aria-label="日期表图例">
          <span className={s.legendItem}>
            <i className={s.lgPlan} />计划运动
          </span>
          <span className={s.legendItem}>
            <i className={s.lgDone} />已完成
          </span>
          <span className={s.legendItem}>
            <i className={s.lgToday} />今天
          </span>
        </div>
      </section>

      {/* ---------- 选中日期的日程详情 ---------- */}
      <section className={s.daySection} aria-label="当日运动日程">
        <div className={s.secHead}>
          <h2 className={s.secTitle}>{shortDateTitle(selectedDate)}</h2>
          <button
            type="button"
            className={s.secAction}
            onClick={() => openCreateForDate(selectedDate)}
          >
            + 排一场运动
          </button>
        </div>

        {selectedCell && selectedCell.plans.length > 0 ? (
          <div className={s.planList}>
            {selectedCell.plans.map((plan) => {
              const meta = getLiteSport(plan.sport);
              const isDone = plan.completedDates.includes(selectedDate);
              return (
                <Card
                  key={plan.id}
                  variant="raised"
                  pad="md"
                  className={`${s.planCard} ${isDone ? s.planCardDone : ''}`}
                  style={{ borderLeft: `4px solid ${meta.accent}` }}
                >
                  <div className={s.planTop}>
                    <span className={s.planAvatar} style={{ background: meta.softBg }}>
                      <SportMascot sport={plan.sport} size={40} />
                    </span>
                    <div className={s.planInfo}>
                      <div className={s.planTitleRow}>
                        <strong className={s.planName}>{meta.name}</strong>
                        <span className={s.planTime}>{plan.time}</span>
                        <span className={s.planDur}>{plan.durationMin} 分钟</span>
                      </div>
                      <p className={s.planMeta}>
                        {formatRepeatSummary(plan.repeatDays)}
                        {plan.location ? ` · ${plan.location}` : ''}
                      </p>
                      {plan.note && <p className={s.planNote}>{plan.note}</p>}
                    </div>
                  </div>

                  <div className={s.planFoot}>
                    <span className={s.remindBadge}>
                      {plan.watchReminder
                        ? `手表${formatReminderLead(plan.remindLeadMin)}`
                        : '无手表提醒'}
                    </span>
                    <div className={s.planBtns}>
                      <button
                        type="button"
                        className={s.btnStart}
                        onClick={() => launchSportWorkout(plan.sport)}
                      >
                        去开练
                      </button>
                      <button
                        type="button"
                        className={`${s.btnLite} ${isDone ? s.btnDoneOn : ''}`}
                        onClick={() => {
                          haptic('success');
                          toggleCompleteDate(plan.id, selectedDate);
                        }}
                      >
                        {isDone ? '已完成' : '打卡'}
                      </button>
                      <button
                        type="button"
                        className={s.btnLite}
                        onClick={() => handleExportSingle(plan)}
                      >
                        推手表
                      </button>
                      <button
                        type="button"
                        className={s.btnLite}
                        onClick={() => openEdit(plan)}
                      >
                        改
                      </button>
                      <button
                        type="button"
                        className={s.btnDel}
                        onClick={() => {
                          haptic('light');
                          removePlan(plan.id);
                          toast('已删除该运动日程', { tone: 'neutral' });
                        }}
                      >
                        删
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card variant="raised" pad="md" className={s.emptyBox}>
            <p className={s.emptyText}>这一天还没有安排运动计划</p>
            <div className={s.emptyBtns}>
              <button
                type="button"
                className={s.emptyPrimary}
                onClick={() => openCreateForDate(selectedDate)}
              >
                + 安排这一天的运动
              </button>
              {plans.length === 0 && (
                <button
                  type="button"
                  className={s.emptyGhost}
                  onClick={() => {
                    haptic('success');
                    loadSamplePlans();
                    toast('已载入每周运动示例日程（攀岩 / 跑步 / 游泳）', { tone: 'flash' });
                  }}
                >
                  载入周计划示例
                </button>
              )}
            </div>
          </Card>
        )}

        {/* 当日已完成运动实绩 */}
        {selectedCell && selectedCell.doneSports.length > 0 && (
          <div className={s.doneSummaryBar}>
            <span className={s.doneSummaryLbl}>当日已记录：</span>
            <div className={s.doneTags}>
              {selectedCell.doneSports.map((sp) => (
                <span
                  key={sp}
                  className={s.doneTag}
                  style={{
                    background: getLiteSport(sp).softBg,
                    color: sp === 'climbing' ? '#574a00' : getLiteSport(sp).accent,
                  }}
                >
                  {getLiteSport(sp).name}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ---------- 全部已排计划总览 ---------- */}
      {plans.length > 0 && (
        <section className={s.daySection} aria-label="全部固定与待办计划">
          <div className={s.secHead}>
            <h2 className={s.secTitle}>全部计划（{plans.length}）</h2>
            <button type="button" className={s.secAction} onClick={handleExportAll}>
              全部同步手表
            </button>
          </div>
          <div className={s.compactList}>
            {plans.map((pl) => {
              const meta = getLiteSport(pl.sport);
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={s.compactRow}
                  onClick={() => {
                    haptic('light');
                    setSelectedDate(pl.date);
                    setYm(pl.date.slice(0, 7));
                    openEdit(pl);
                  }}
                >
                  <SportMascot sport={pl.sport} size={32} />
                  <div className={s.compactBody}>
                    <strong>
                      {meta.name} · {pl.time}
                    </strong>
                    <span>
                      {formatRepeatSummary(pl.repeatDays)} · {pl.durationMin} 分钟
                      {pl.watchReminder ? ` · 手表${formatReminderLead(pl.remindLeadMin)}` : ''}
                    </span>
                  </div>
                  <span className={s.compactArrow} aria-hidden="true">›</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <ScheduleFormSheet
        open={formOpen}
        defaultDate={selectedDate}
        editing={editingPlan}
        onClose={() => {
          setFormOpen(false);
          setEditingPlan(null);
        }}
        onSave={handleSavePlan}
      />

      <WatchReminderSheet
        open={watchSheetOpen}
        plans={plans}
        onClose={() => setWatchSheetOpen(false)}
      />
    </div>
  );
}
