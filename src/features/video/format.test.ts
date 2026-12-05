import { describe, it, expect } from 'vitest';
import { dataUrlBytes, formatBytes, formatDuration, splitDate } from './format';

describe('formatBytes', () => {
  it('0 / 负数 / 非数字都显示 0 B', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-5)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
  });
  it('B / KB / MB / GB 的边界', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1024 * 1024 * 1.5)).toBe('1.5 MB');
    expect(formatBytes(1024 * 1024 * 150)).toBe('150 MB');
    expect(formatBytes(1024 ** 3 * 10)).toBe('10 GB');
    expect(formatBytes(1024 ** 3 * 1.25)).toBe('1.3 GB');
  });
});

describe('formatDuration', () => {
  it('空值与 0 返回空串', () => {
    expect(formatDuration()).toBe('');
    expect(formatDuration(0)).toBe('');
    expect(formatDuration(-3)).toBe('');
  });
  it('分:秒补零;超过一小时带小时', () => {
    expect(formatDuration(9)).toBe('0:09');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
});

describe('日期展示', () => {
  it('splitDate 去掉前导零', () => {
    expect(splitDate('2026-12-03')).toEqual({ ym: '2026-12', label: '12 月 3 日' });
  });
});

describe('dataUrlBytes', () => {
  it('按 base64 长度估算,忽略头部', () => {
    // 'AAAA' 4 字符 → 3 字节
    expect(dataUrlBytes('data:image/jpeg;base64,AAAA')).toBe(3);
  });
  it('没有逗号时按整串算', () => {
    expect(dataUrlBytes('AAAA')).toBe(3);
  });
});
