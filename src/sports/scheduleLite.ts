import { useEffect, useState } from 'react';
import type { LiteSportId } from './summaryLite';

export type ReminderLeadMin = 0 | 15 | 30 | 60;

/** 一条运动日程计划（支持单次或每周固定重复 + 手表提醒配置） */
export interface WorkoutPlan {
  id: string;
  sport: LiteSportId;
  /** 首次/单次计划日期 YYYY-MM-DD */
  date: string;
  /** 开始时间 HH:mm（24 小时制） */
  time: string;
  /** 预计时长（分钟） */
  durationMin: number;
  /** 重复星期（0=周日, 1=周一 ... 6=周六）；空数组表示仅单次 */
  repeatDays: number[];
  /** 地点或馆名（可选） */
  location?: string;
  /** 训练目标/备注（可选） */
  note?: string;
  /** 是否开启手表/系统提醒 */
  watchReminder: boolean;
  /** 提前多少分钟提醒（0=准点, 15, 30, 60） */
  remindLeadMin: ReminderLeadMin;
  /** 已打卡完成的日期集合（YYYY-MM-DD），兼容重复日程按天打卡 */
  completedDates: string[];
  createdAt: number;
  updatedAt: number;
}

export interface UpcomingPlanOccurrence {
  plan: WorkoutPlan;
  date: string;
  startMs: number;
  isToday: boolean;
  isTomorrow: boolean;
}

export const SCHEDULE_STORAGE_KEY = 'sendit.schedule.v1';
export const SCHEDULE_CHANGED_EVENT = 'sendit:schedule-changed';

export function parseLocalDateTime(dateStr: string, timeStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 19, Number.isFinite(mm) ? mm : 0, 0, 0).getTime();
}

export function formatLocalDateStr(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readLiteWorkoutPlans(): WorkoutPlan[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { plans?: unknown };
    const list = Array.isArray(parsed?.plans) ? parsed.plans : Array.isArray(parsed) ? parsed : [];
    return list.filter(
      (x): x is WorkoutPlan =>
        Boolean(x) &&
        typeof x === 'object' &&
        typeof (x as WorkoutPlan).id === 'string' &&
        typeof (x as WorkoutPlan).sport === 'string' &&
        typeof (x as WorkoutPlan).date === 'string' &&
        typeof (x as WorkoutPlan).time === 'string',
    );
  } catch {
    return [];
  }
}

/** 计算指定计划在 [nowMs - 30min, +14天] 内最近一次未完成的场次 */
export function getNextOccurrence(plan: WorkoutPlan, nowMs = Date.now()): UpcomingPlanOccurrence | null {
  const todayDt = new Date(nowMs);
  const todayStr = formatLocalDateStr(todayDt);
  const tomorrowDt = new Date(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate() + 1);
  const tomorrowStr = formatLocalDateStr(tomorrowDt);
  const cutoff = nowMs - 30 * 60_000;

  if (!plan.repeatDays || plan.repeatDays.length === 0) {
    if (plan.completedDates?.includes(plan.date)) return null;
    const ms = parseLocalDateTime(plan.date, plan.time);
    if (ms < cutoff) return null;
    return {
      plan,
      date: plan.date,
      startMs: ms,
      isToday: plan.date === todayStr,
      isTomorrow: plan.date === tomorrowStr,
    };
  }

  // 每周重复：向后扫描 14 天找到最近未完成的一天
  for (let offset = 0; offset < 14; offset += 1) {
    const dt = new Date(todayDt.getFullYear(), todayDt.getMonth(), todayDt.getDate() + offset);
    const dStr = formatLocalDateStr(dt);
    if (dStr < plan.date) continue;
    if (!plan.repeatDays.includes(dt.getDay())) continue;
    if (plan.completedDates?.includes(dStr)) continue;
    const ms = parseLocalDateTime(dStr, plan.time);
    if (ms < cutoff) continue;
    return {
      plan,
      date: dStr,
      startMs: ms,
      isToday: dStr === todayStr,
      isTomorrow: dStr === tomorrowStr,
    };
  }
  return null;
}

export function pickNextUpcomingPlan(plans: WorkoutPlan[], nowMs = Date.now()): UpcomingPlanOccurrence | null {
  let best: UpcomingPlanOccurrence | null = null;
  for (const p of plans) {
    const occ = getNextOccurrence(p, nowMs);
    if (occ && (!best || occ.startMs < best.startMs)) {
      best = occ;
    }
  }
  return best;
}

export function formatReminderLead(min: ReminderLeadMin): string {
  if (min === 0) return '准点提醒';
  if (min === 60) return '提前 1 小时';
  return `提前 ${min} 分钟`;
}

/** 响应式读取轻量运动日程列表（零重依赖，供首页与我的页使用） */
export function useLiteWorkoutPlans(): WorkoutPlan[] {
  const [plans, setPlans] = useState<WorkoutPlan[]>(() => readLiteWorkoutPlans());

  useEffect(() => {
    const refresh = () => setPlans(readLiteWorkoutPlans());
    window.addEventListener(SCHEDULE_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(SCHEDULE_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return plans;
}

const LITE_FIRED_KEY = 'sendit.schedule-fired.v1';

/** 轻量全局提醒检查（供 AppShell 在任意页面定时执行，零重依赖；通知已授权时自动推送并镜像至手表） */
export async function checkLiteDueReminders(
  getSportName: (sport: LiteSportId) => string,
  nowMs = Date.now(),
): Promise<number> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 0;
  if (Notification.permission !== 'granted') return 0;
  const plans = readLiteWorkoutPlans();
  if (plans.length === 0) return 0;

  let fired: Set<string>;
  try {
    const raw = window.localStorage.getItem(LITE_FIRED_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    fired = new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    fired = new Set();
  }

  let sent = 0;
  for (const plan of plans) {
    if (!plan.watchReminder) continue;
    const occ = getNextOccurrence(plan, nowMs);
    if (!occ) continue;
    const triggerMs = occ.startMs - plan.remindLeadMin * 60_000;
    if (nowMs < triggerMs || nowMs > occ.startMs + 10 * 60_000) continue;
    const key = `${plan.id}@${occ.date}@${plan.time}`;
    if (fired.has(key)) continue;

    const title = `MiGo · ${getSportName(plan.sport)}即将开始（${plan.time}）`;
    const body = `${plan.location ? `${plan.location} · ` : ''}预计 ${plan.durationMin} 分钟${plan.note ? ` · ${plan.note}` : ''}`;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, { body, tag: key });
          fired.add(key);
          sent += 1;
          continue;
        }
      }
      new Notification(title, { body, tag: key });
      fired.add(key);
      sent += 1;
    } catch {
      // ignore notification delivery errors
    }
  }

  if (sent > 0) {
    try {
      window.localStorage.setItem(LITE_FIRED_KEY, JSON.stringify(Array.from(fired).slice(-60)));
    } catch {
      // ignore
    }
  }
  return sent;
}
