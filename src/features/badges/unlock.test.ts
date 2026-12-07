import { describe, it, expect } from 'vitest';
import type { BadgeState } from '@/lib/achievements';
import { badgeUnlockView } from './unlock';

const badge = (id: string, name: string, en: string): BadgeState => ({
  def: { id, name, en, desc: `${name} 的描述`, icon: 'flag', tier: 'common', target: 1, progress: () => 1 },
  progress: 1,
  unlocked: true,
});

describe('badgeUnlockView', () => {
  it('单个徽章:沿用原来的文案与无障碍名', () => {
    const v = badgeUnlockView([badge('b1', '初次登场', 'FIRST SEND')]);
    expect(v.multiple).toBe(false);
    expect(v.title).toBe('初次登场');
    expect(v.english).toBe('FIRST SEND');
    expect(v.ariaLabel).toBe('解锁徽章:初次登场');
  });

  it('多个徽章合并成一层:标题带数量,英文并列,无障碍名列出全部', () => {
    const v = badgeUnlockView([
      badge('b1', '初次登场', 'FIRST SEND'),
      badge('b2', 'V5 突破', 'V5 BREAK'),
      badge('b3', 'V3 突破', 'V3 BREAK'),
    ]);
    expect(v.multiple).toBe(true);
    expect(v.kicker).toContain('3');
    expect(v.title).toBe('解锁 3 个徽章');
    expect(v.english).toBe('FIRST SEND · V5 BREAK · V3 BREAK');
    expect(v.ariaLabel).toBe('解锁 3 个徽章:初次登场、V5 突破、V3 突破');
  });

  it('空列表不崩(组件里会直接不渲染)', () => {
    const v = badgeUnlockView([]);
    expect(v.multiple).toBe(false);
    expect(v.title).toBe('');
    expect(v.ariaLabel).toBe('解锁徽章');
  });
});
