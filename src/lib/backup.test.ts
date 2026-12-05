import { describe, it, expect } from 'vitest';
import { describeLastBackup, shouldRemindBackup } from './backup';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 5);
const at = (climbs: number, isDemo = false) => ({ climbs, isDemo, now });

describe('shouldRemindBackup', () => {
  it('线路不足 20 条不提醒', () => {
    expect(shouldRemindBackup(at(19), {})).toBe(false);
  });
  it('演示数据不提醒', () => {
    expect(shouldRemindBackup(at(100, true), {})).toBe(false);
  });
  it('满 20 条且从没备份过 → 提醒', () => {
    expect(shouldRemindBackup(at(20), {})).toBe(true);
  });
  it('点过"之后再说"7 天内不提醒,过后再提醒', () => {
    expect(shouldRemindBackup(at(30), { dismissedAt: now - 3 * DAY })).toBe(false);
    expect(shouldRemindBackup(at(30), { dismissedAt: now - 8 * DAY })).toBe(true);
  });
  it('刚备份过且新增不多 → 不提醒', () => {
    expect(shouldRemindBackup(at(30), { lastExportAt: now - 2 * DAY, lastExportClimbs: 25 })).toBe(false);
  });
  it('备份后新增满 20 条 → 提醒', () => {
    expect(shouldRemindBackup(at(50), { lastExportAt: now - 2 * DAY, lastExportClimbs: 30 })).toBe(true);
  });
  it('备份超过 30 天 → 提醒', () => {
    expect(shouldRemindBackup(at(30), { lastExportAt: now - 31 * DAY, lastExportClimbs: 30 })).toBe(true);
  });
});

describe('describeLastBackup', () => {
  it('没备份过为 null', () => expect(describeLastBackup({}, now)).toBeNull());
  it('当天与天数', () => {
    expect(describeLastBackup({ lastExportAt: now - 1000 }, now)).toBe('今天');
    expect(describeLastBackup({ lastExportAt: now - 5 * DAY }, now)).toBe('5 天前');
  });
});
