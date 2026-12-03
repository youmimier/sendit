import type { Session } from '@/types';

// ⚠️ Phase 0 桩 —— 签名已冻结(docs/CONTRACTS.md §6),由 W3 实现。

export interface BadgeDef {
  id: string;
  name: string; // 中文名
  en: string; // 英文名
  desc: string;
  /** 图标 key,对应 features/badges 内的 SVG */
  icon: string;
  tier: 'common' | 'rare' | 'epic';
  target: number;
  progress: (sessions: Session[]) => number;
}

export interface BadgeState {
  def: BadgeDef;
  progress: number;
  unlocked: boolean;
  /** 推算出的解锁日期 'YYYY-MM-DD',W3 可选实现 */
  unlockedOn?: string;
}

export function evaluate(_sessions: Session[]): BadgeState[] {
  return [];
}
