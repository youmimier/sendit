import { describe, it, expect } from 'vitest';
import {
  addDays, addMonths, currentYM, daysInMonth, formatDuration, parseDate,
  toDateStr, toYM, weekStart, weekdayCn,
} from './date';

describe('formatDuration', () => {
  it('分秒 / 时分秒', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(59_000)).toBe('00:59');
    expect(formatDuration(60_000)).toBe('01:00');
    expect(formatDuration(3_600_000)).toBe('1:00:00');
    expect(formatDuration(3_661_000)).toBe('1:01:01');
  });

  it('负数按 0(时钟回拨)', () => {
    expect(formatDuration(-5000)).toBe('00:00');
  });

  it('脏数据给占位,不吐 NaN', () => {
    // 导入的备份里 endedAt 可能是字符串或缺失,相减得到 NaN
    expect(formatDuration(NaN)).toBe('--:--');
    expect(formatDuration(Infinity)).toBe('--:--');
    expect(formatDuration(undefined as unknown as number)).toBe('--:--');
  });
});

describe('日期字符串', () => {
  it('toDateStr / parseDate 往返', () => {
    expect(toDateStr(parseDate('2025-03-09'))).toBe('2025-03-09');
    expect(toDateStr(new Date(2025, 0, 1))).toBe('2025-01-01');
  });

  it('toYM 同时吃字符串和 Date', () => {
    expect(toYM('2025-03-09')).toBe('2025-03');
    expect(toYM(new Date(2025, 2, 9))).toBe('2025-03');
    expect(currentYM()).toMatch(/^\d{4}-\d{2}$/);
  });

  it('addMonths 跨年', () => {
    expect(addMonths('2025-01', -1)).toBe('2024-12');
    expect(addMonths('2025-12', 1)).toBe('2026-01');
    expect(addMonths('2025-06', -18)).toBe('2023-12');
  });

  it('addDays 跨月跨年', () => {
    expect(addDays('2025-01-31', 1)).toBe('2025-02-01');
    expect(addDays('2025-01-01', -1)).toBe('2024-12-31');
  });

  it('weekStart 以周一为起点', () => {
    expect(weekStart('2025-03-09')).toBe('2025-03-03'); // 周日 → 本周一
    expect(weekStart('2025-03-03')).toBe('2025-03-03'); // 周一 → 自己
    expect(weekStart('2025-03-08')).toBe('2025-03-03'); // 周六
  });

  it('daysInMonth 含闰年', () => {
    expect(daysInMonth('2024-02')).toBe(29);
    expect(daysInMonth('2025-02')).toBe(28);
    expect(daysInMonth('2025-04')).toBe(30);
  });

  it('weekdayCn', () => {
    expect(weekdayCn('2025-03-09')).toBe('周日');
    expect(weekdayCn('2025-03-10')).toBe('周一');
  });
});
