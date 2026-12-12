import { describe, expect, it } from 'vitest';
import { readThemeMode, resolveTheme } from './theme';

describe('theme 深浅色主题引擎', () => {
  it('Node 环境下默认回退为 system / light 不抛错', () => {
    expect(readThemeMode()).toBe('system');
    expect(resolveTheme('system')).toBe('light');
  });

  it('显式指定 light / dark 时准确解析', () => {
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
  });
});
