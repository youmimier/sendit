import { create } from 'zustand';
import { getLiteSport, type LiteSportId } from './summaryLite';
import {
  SCHEDULE_CHANGED_EVENT,
  SCHEDULE_STORAGE_KEY,
  formatLocalDateStr,
  getNextOccurrence,
  parseLocalDateTime,
  readLiteWorkoutPlans,
  type ReminderLeadMin,
  type UpcomingPlanOccurrence,
  type WorkoutPlan,
} from './scheduleLite';

export type { ReminderLeadMin, UpcomingPlanOccurrence, WorkoutPlan } from './scheduleLite';
export {
  formatLocalDateStr,
  formatReminderLead,
  getNextOccurrence,
  parseLocalDateTime,
  pickNextUpcomingPlan,
} from './scheduleLite';

export type NewWorkoutPlanInput = Omit<WorkoutPlan, 'id' | 'completedDates' | 'createdAt' | 'updatedAt'>;

interface ScheduleState {
  plans: WorkoutPlan[];
  addPlan: (input: NewWorkoutPlanInput) => WorkoutPlan;
  updatePlan: (id: string, patch: Partial<NewWorkoutPlanInput>) => void;
  removePlan: (id: string) => void;
  toggleCompleteDate: (id: string, date: string) => void;
  loadSamplePlans: () => void;
}

function savePlansToStorage(plans: WorkoutPlan[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify({ v: 1, plans }));
    window.dispatchEvent(new Event(SCHEDULE_CHANGED_EVENT));
  } catch {
    // 隐私模式或存储受限时静默降级
  }
}

function genPlanId(): string {
  return `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  plans: readLiteWorkoutPlans(),

  addPlan: (input) => {
    const now = Date.now();
    const plan: WorkoutPlan = {
      ...input,
      id: genPlanId(),
      repeatDays: Array.from(new Set(input.repeatDays)).sort((a, b) => a - b),
      completedDates: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [plan, ...get().plans];
    savePlansToStorage(next);
    set({ plans: next });
    return plan;
  },

  updatePlan: (id, patch) => {
    const now = Date.now();
    const next = get().plans.map((p) =>
      p.id === id
        ? {
            ...p,
            ...patch,
            repeatDays: patch.repeatDays
              ? Array.from(new Set(patch.repeatDays)).sort((a, b) => a - b)
              : p.repeatDays,
            updatedAt: now,
          }
        : p,
    );
    savePlansToStorage(next);
    set({ plans: next });
  },

  removePlan: (id) => {
    const next = get().plans.filter((p) => p.id !== id);
    savePlansToStorage(next);
    set({ plans: next });
  },

  toggleCompleteDate: (id, date) => {
    const now = Date.now();
    const next = get().plans.map((p) => {
      if (p.id !== id) return p;
      const exists = p.completedDates.includes(date);
      const completedDates = exists
        ? p.completedDates.filter((d) => d !== date)
        : [...p.completedDates, date];
      return { ...p, completedDates, updatedAt: now };
    });
    savePlansToStorage(next);
    set({ plans: next });
  },

  loadSamplePlans: () => {
    const today = new Date();
    const d0 = formatLocalDateStr(today);
    const d1 = formatLocalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
    const d3 = formatLocalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3));
    const now = Date.now();
    const samples: WorkoutPlan[] = [
      {
        id: 'sample_climb_plan',
        sport: 'climbing',
        date: d0,
        time: '19:30',
        durationMin: 90,
        repeatDays: [2, 4, 6],
        location: '常去抱石馆',
        note: '热身 15 分钟后冲 2 条项目线',
        watchReminder: true,
        remindLeadMin: 30,
        completedDates: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sample_run_plan',
        sport: 'running',
        date: d1,
        time: '07:30',
        durationMin: 40,
        repeatDays: [1, 3, 5],
        location: '城市公园慢跑道',
        note: '5 km 轻松有氧，心率控在 145 左右',
        watchReminder: true,
        remindLeadMin: 15,
        completedDates: [],
        createdAt: now - 1,
        updatedAt: now - 1,
      },
      {
        id: 'sample_swim_plan',
        sport: 'swimming',
        date: d3,
        time: '18:30',
        durationMin: 45,
        repeatDays: [0],
        location: '标准 25m 泳池',
        note: '自由泳 1000m 放松恢复',
        watchReminder: true,
        remindLeadMin: 30,
        completedDates: [],
        createdAt: now - 2,
        updatedAt: now - 2,
      },
    ];
    const existingIds = new Set(get().plans.map((p) => p.id));
    const merged = [...get().plans, ...samples.filter((s) => !existingIds.has(s.id))];
    savePlansToStorage(merged);
    set({ plans: merged });
  },
}));

/** 判断某条计划是否落在指定日期 YYYY-MM-DD 上 */
export function planOccursOnDate(plan: WorkoutPlan, dateStr: string): boolean {
  if (!plan.repeatDays || plan.repeatDays.length === 0) {
    return plan.date === dateStr;
  }
  if (dateStr < plan.date) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dow = new Date(y, m - 1, d).getDay();
  return plan.repeatDays.includes(dow);
}

/** 生成指定月份 (YYYY-MM) 的完整 42 格日期表矩阵（周一为一周起点） */
export interface ScheduleCalendarCell {
  date: string;
  dayNum: number;
  inMonth: boolean;
  isToday: boolean;
  plans: WorkoutPlan[];
  doneSports: LiteSportId[];
}

export function buildScheduleMonthGrid(
  ym: string,
  plans: WorkoutPlan[],
  doneByDate: Map<string, LiteSportId[]>,
  todayStr: string,
): ScheduleCalendarCell[] {
  const [y, m] = ym.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  // 周一=0 ... 周日=6
  const leadEmpty = (firstDay.getDay() + 6) % 7;
  const startDt = new Date(y, m - 1, 1 - leadEmpty);
  const cells: ScheduleCalendarCell[] = [];

  for (let i = 0; i < 42; i += 1) {
    const dt = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate() + i);
    const dateStr = formatLocalDateStr(dt);
    const dayPlans = plans
      .filter((p) => planOccursOnDate(p, dateStr))
      .sort((a, b) => a.time.localeCompare(b.time));
    cells.push({
      date: dateStr,
      dayNum: dt.getDate(),
      inMonth: dt.getMonth() === m - 1,
      isToday: dateStr === todayStr,
      plans: dayPlans,
      doneSports: doneByDate.get(dateStr) ?? [],
    });
  }
  return cells;
}

const ICS_BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsLocalStamp(ms: number): string {
  const dt = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
}

function formatIcsUtcStamp(ms: number): string {
  const dt = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}${pad(dt.getUTCSeconds())}Z`;
}

/**
 * 生成标准 RFC 5545 .ics 日历文件（含 VALARM 震动提醒与 RRULE 周重复）。
 * 导入 iPhone / Android 系统日历后，Apple Watch / 佳明 / 华为 / 高驰手表将自动同步并到点震动提醒。
 */
export function buildScheduleIcs(plans: WorkoutPlan[], siteOrigin = 'https://youmimier.github.io/sendit'): string {
  const nowStamp = formatIcsUtcStamp(Date.now());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MiGo Banana Club//Workout Schedule//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:MiGo 香蕉派运动日程',
  ];

  for (const plan of plans) {
    const meta = getLiteSport(plan.sport);
    const startMs = parseLocalDateTime(plan.date, plan.time);
    if (!startMs) continue;
    const endMs = startMs + Math.max(15, plan.durationMin) * 60_000;
    const launchUrl =
      plan.sport === 'climbing'
        ? `${siteOrigin.replace(/\/$/, '')}/log`
        : `${siteOrigin.replace(/\/$/, '')}/sports?focus=${plan.sport}&record=1`;

    const descParts = [
      `运动项目：${meta.name}（预计 ${plan.durationMin} 分钟）`,
      plan.note?.trim() ? `训练目标：${plan.note.trim()}` : '',
      `一键开始记录：${launchUrl}`,
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${plan.id}@migo.sendit`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${formatIcsLocalStamp(startMs)}`);
    lines.push(`DTEND:${formatIcsLocalStamp(endMs)}`);
    lines.push(`SUMMARY:${escapeIcsText(`MiGo ${meta.name}${plan.location ? ` · ${plan.location}` : ''}`)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    if (plan.location?.trim()) {
      lines.push(`LOCATION:${escapeIcsText(plan.location.trim())}`);
    }
    if (plan.repeatDays && plan.repeatDays.length > 0) {
      const byDay = plan.repeatDays.map((d) => ICS_BYDAY[d]).filter(Boolean).join(',');
      if (byDay) lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`);
    }
    if (plan.watchReminder) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(`准备开始 ${meta.name}（${plan.time}）`)}`);
      lines.push(plan.remindLeadMin === 0 ? 'TRIGGER:PT0M' : `TRIGGER:-PT${plan.remindLeadMin}M`);
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/** 触发浏览器下载 / 唤起系统日历打开 .ics（iOS Safari 会直接弹出「添加到日历」并同步 Apple Watch） */
export function downloadScheduleIcs(plans: WorkoutPlan[], filename = 'migo-workout-schedule.ics'): boolean {
  if (typeof window === 'undefined' || plans.length === 0) return false;
  try {
    const ics = buildScheduleIcs(plans);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export type NotificationStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationStatus(): NotificationStatus {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestReminderPermission(): Promise<NotificationStatus> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

async function fireSystemNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag,
          icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
        });
        return true;
      }
    }
    new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestWatchReminder(sport: LiteSportId = 'climbing'): Promise<boolean> {
  const meta = getLiteSport(sport);
  return fireSystemNotification(
    `MiGo 香蕉派 · ${meta.name}提醒测试`,
    '已开启系统通知镜像的手表将同步震动。建议同时导出 .ics 添加到系统日历，息屏也能稳定提醒。',
    'migo-watch-test',
  );
}

const FIRED_REMINDER_KEY = 'sendit.schedule-fired.v1';

function readFiredSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(FIRED_REMINDER_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeFiredSet(set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    // 仅保留最近 60 条避免膨胀
    const arr = Array.from(set).slice(-60);
    window.localStorage.setItem(FIRED_REMINDER_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
}

/** 检查当前是否有到点的手表/系统通知提醒（在应用打开时由定时器调用） */
export async function checkDueReminders(plans: WorkoutPlan[], nowMs = Date.now()): Promise<number> {
  if (getNotificationStatus() !== 'granted') return 0;
  const fired = readFiredSet();
  let sentCount = 0;

  for (const plan of plans) {
    if (!plan.watchReminder) continue;
    const occ: UpcomingPlanOccurrence | null = getNextOccurrence(plan, nowMs);
    if (!occ) continue;
    const triggerMs = occ.startMs - plan.remindLeadMin * 60_000;
    // 在触发窗口内（提前触发点到开始后 10 分钟内）且尚未发过
    if (nowMs >= triggerMs && nowMs <= occ.startMs + 10 * 60_000) {
      const key = `${plan.id}@${occ.date}@${plan.time}`;
      if (fired.has(key)) continue;
      const meta = getLiteSport(plan.sport);
      const ok = await fireSystemNotification(
        `MiGo · ${meta.name}即将开始（${plan.time}）`,
        `${plan.location ? `${plan.location} · ` : ''}预计 ${plan.durationMin} 分钟${plan.note ? ` · ${plan.note}` : ''}`,
        key,
      );
      if (ok) {
        fired.add(key);
        sentCount += 1;
      }
    }
  }

  if (sentCount > 0) writeFiredSet(fired);
  return sentCount;
}

export const WEEKDAY_SHORT_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function formatRepeatSummary(repeatDays: number[]): string {
  if (!repeatDays || repeatDays.length === 0) return '仅当天';
  if (repeatDays.length === 7) return '每天';
  const sorted = [...repeatDays].sort((a, b) => a - b);
  if (sorted.join(',') === '1,2,3,4,5') return '工作日';
  if (sorted.join(',') === '0,6') return '每周末';
  return `每周${sorted.map((d) => WEEKDAY_SHORT_LABELS[d]).join('、')}`;
}
