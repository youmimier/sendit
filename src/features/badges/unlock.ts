import type { BadgeState } from '@/lib/achievements';

export interface BadgeUnlockView {
  multiple: boolean;
  kicker: string;
  title: string;
  english: string;
  ariaLabel: string;
}

/** 一层徽章弹层的文案。一次解锁多个时合并成一层(标题写明数量),不再是队列。 */
export function badgeUnlockView(list: BadgeState[]): BadgeUnlockView {
  const n = list.length;
  if (n <= 1) {
    const one = list[0];
    return {
      multiple: false,
      kicker: 'NEW BADGE / 解锁',
      title: one?.def.name ?? '',
      english: one?.def.en ?? '',
      ariaLabel: one ? `解锁徽章:${one.def.name}` : '解锁徽章',
    };
  }
  return {
    multiple: true,
    kicker: `NEW BADGES / 解锁 ${n} 个`,
    title: `解锁 ${n} 个徽章`,
    english: list.map((b) => b.def.en).join(' · '),
    ariaLabel: `解锁 ${n} 个徽章:${list.map((b) => b.def.name).join('、')}`,
  };
}
