import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from '@/ui';
import {
  buildScheduleIcs,
  buildScheduleMonthGrid,
  formatReminderLead,
  formatRepeatSummary,
  pickNextUpcomingPlan,
  planOccursOnDate,
  type WorkoutPlan,
} from './schedule';
import SchedulePage from '@/pages/Schedule';

function makePlan(overrides: Partial<WorkoutPlan> = {}): WorkoutPlan {
  return {
    id: 'p1',
    sport: 'running',
    date: '2026-12-12',
    time: '19:30',
    durationMin: 45,
    repeatDays: [],
    location: '滨江跑道',
    note: '轻松 5km',
    watchReminder: true,
    remindLeadMin: 30,
    completedDates: [],
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe('运动日程表与手表提醒 (.ics)', () => {
  it('正确判断单次与每周重复日程落点', () => {
    const once = makePlan({ date: '2026-12-12', repeatDays: [] });
    expect(planOccursOnDate(once, '2026-12-12')).toBe(true);
    expect(planOccursOnDate(once, '2026-12-19')).toBe(false);

    // 2026-12-12 是周六(6)，2026-12-14 是周一(1)
    const weekly = makePlan({ date: '2026-12-12', repeatDays: [1, 6] });
    expect(planOccursOnDate(weekly, '2026-12-11')).toBe(false); // 早于起始日
    expect(planOccursOnDate(weekly, '2026-12-12')).toBe(true);
    expect(planOccursOnDate(weekly, '2026-12-13')).toBe(false);
    expect(planOccursOnDate(weekly, '2026-12-14')).toBe(true);
  });

  it('生成完整 42 格月历矩阵并标注计划与已完成运动', () => {
    const plan = makePlan({ date: '2026-12-15', repeatDays: [] });
    const done = new Map([['2026-12-12', ['climbing' as const]]]);
    const grid = buildScheduleMonthGrid('2026-12', [plan], done, '2026-12-12');
    expect(grid).toHaveLength(42);
    const d12 = grid.find((c) => c.date === '2026-12-12');
    const d15 = grid.find((c) => c.date === '2026-12-15');
    expect(d12?.isToday).toBe(true);
    expect(d12?.doneSports).toEqual(['climbing']);
    expect(d15?.plans).toHaveLength(1);
    expect(d15?.plans[0]?.id).toBe('p1');
  });

  it('pickNextUpcomingPlan 按时间顺序选出最近未完成日程', () => {
    const now = new Date(2026, 11, 12, 18, 0, 0).getTime();
    const pLate = makePlan({ id: 'late', date: '2026-12-13', time: '08:00' });
    const pSoon = makePlan({ id: 'soon', date: '2026-12-12', time: '19:30' });
    const pDone = makePlan({
      id: 'done',
      date: '2026-12-12',
      time: '18:30',
      completedDates: ['2026-12-12'],
    });
    const next = pickNextUpcomingPlan([pLate, pDone, pSoon], now);
    expect(next?.plan.id).toBe('soon');
    expect(next?.isToday).toBe(true);
  });

  it('导出标准 RFC 5545 .ics 文件，包含 RRULE 与 VALARM 手表提前提醒', () => {
    const plan = makePlan({
      id: 'ics-1',
      sport: 'climbing',
      date: '2026-12-14',
      time: '20:00',
      durationMin: 90,
      repeatDays: [1, 3, 5],
      watchReminder: true,
      remindLeadMin: 15,
    });
    const ics = buildScheduleIcs([plan], 'https://youmimier.github.io/sendit');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('UID:ics-1@migo.sendit');
    expect(ics).toContain('DTSTART:20261214T200000');
    expect(ics).toContain('DTEND:20261214T213000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-PT15M');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('重复周期与提前提醒文案格式化准确', () => {
    expect(formatRepeatSummary([])).toBe('仅当天');
    expect(formatRepeatSummary([1, 2, 3, 4, 5])).toBe('工作日');
    expect(formatRepeatSummary([0, 6])).toBe('每周末');
    expect(formatRepeatSummary([1, 3, 5])).toBe('每周一、三、五');
    expect(formatReminderLead(0)).toBe('准点提醒');
    expect(formatReminderLead(30)).toBe('提前 30 分钟');
    expect(formatReminderLead(60)).toBe('提前 1 小时');
  });

  it('SchedulePage SSR 完整渲染日期表与手表提醒主控卡', () => {
    const html = renderToString(
      createElement(
        ToastProvider,
        null,
        createElement(MemoryRouter, { initialEntries: ['/schedule'] }, createElement(SchedulePage)),
      ),
    );
    expect(html).toContain('运动日程表');
    expect(html).toContain('同步到手表 (.ics)');
    expect(html).toContain('提醒设置与测试');
    expect(html).toContain('计划运动');
  });
});
