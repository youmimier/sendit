import type { Session } from '@/types';
import { totals } from './stats';

export type BananaRankId = 'rookie' | 'player' | 'wall' | 'warrior' | 'ultimate';
export type BananaMascotKind = 'baby' | 'climber' | 'warrior';

export interface BananaRankTier {
  id: BananaRankId;
  level: number;
  title: string;
  enTitle: string;
  tagline: string;
  mascot: BananaMascotKind;
  minGrade: number;
  minSends: number;
  minSessions: number;
  accent: string;
  softBg: string;
}

export const BANANA_RANK_TIERS: BananaRankTier[] = [
  {
    id: 'rookie',
    level: 1,
    title: '热身新人',
    enTitle: 'MIGO ROOKIE',
    tagline: '迈出第一步，建立运动节奏',
    mascot: 'baby',
    minGrade: 0,
    minSends: 0,
    minSessions: 0,
    accent: '#D99A00',
    softBg: '#FFF6CC',
  },
  {
    id: 'player',
    level: 2,
    title: '进阶玩家',
    enTitle: 'ACTIVE PLAYER',
    tagline: '状态起势，每周稳定输出',
    mascot: 'climber',
    minGrade: 2,
    minSends: 5,
    minSessions: 2,
    accent: '#14A85D',
    softBg: '#E6F8EE',
  },
  {
    id: 'wall',
    level: 3,
    title: '高阶达人',
    enTitle: 'PRIME ATHLETE',
    tagline: '多维突破，表现持续在线',
    mascot: 'climber',
    minGrade: 4,
    minSends: 20,
    minSessions: 5,
    accent: '#007AFF',
    softBg: '#EAF4FF',
  },
  {
    id: 'warrior',
    level: 4,
    title: '硬核主力',
    enTitle: 'PRO CONTENDER',
    tagline: '强度与技巧兼备，掌控节奏',
    mascot: 'warrior',
    minGrade: 6,
    minSends: 45,
    minSessions: 10,
    accent: '#FF621F',
    softBg: '#FFF0E8',
  },
  {
    id: 'ultimate',
    level: 5,
    title: '全能传奇',
    enTitle: 'APEX LEGEND',
    tagline: '长期主义的见证，自成标杆',
    mascot: 'warrior',
    minGrade: 8,
    minSends: 80,
    minSessions: 18,
    accent: '#B87400',
    softBg: '#FFEC99',
  },
];

export interface BananaRankResult {
  tier: BananaRankTier;
  nextTier: BananaRankTier | null;
  /** 0..1 距离下一等级的真实综合进度 */
  progress: number;
  /** 下一步具体升级提示文案 */
  nextHint: string;
  stats: {
    sessions: number;
    sends: number;
    flashes: number;
    hardestSend: number | null;
  };
}

/**
 * 根据真实攀岩数据（最高完攀难度 + 累计完攀条数 + 有效场次）计算香蕉成长等级，
 * 避免纯签到刷级。
 */
export function computeBananaRank(sessions: Session[]): BananaRankResult {
  const t = totals(sessions);
  const hardest = t.hardestSend ?? -1;
  const sends = t.sends;
  const sessCount = t.sessions;

  let idx = 0;
  for (let i = BANANA_RANK_TIERS.length - 1; i >= 0; i--) {
    const tier = BANANA_RANK_TIERS[i];
    if (hardest >= tier.minGrade && sends >= tier.minSends && sessCount >= tier.minSessions) {
      idx = i;
      break;
    }
  }

  const tier = BANANA_RANK_TIERS[idx];
  const nextTier = idx < BANANA_RANK_TIERS.length - 1 ? BANANA_RANK_TIERS[idx + 1] : null;

  if (!nextTier) {
    return {
      tier,
      nextTier: null,
      progress: 1,
      nextHint: '已登顶最高称号 · 继续刷新个人极限',
      stats: { sessions: sessCount, sends, flashes: t.flashes, hardestSend: t.hardestSend },
    };
  }

  const gradeProg = nextTier.minGrade > 0 ? Math.min(1, Math.max(0, (hardest + 1) / (nextTier.minGrade + 1))) : 1;
  const sendsProg = nextTier.minSends > 0 ? Math.min(1, sends / nextTier.minSends) : 1;
  const sessProg = nextTier.minSessions > 0 ? Math.min(1, sessCount / nextTier.minSessions) : 1;
  const progress = Math.round(((gradeProg * 0.45 + sendsProg * 0.35 + sessProg * 0.20) * 100)) / 100;

  const gaps: string[] = [];
  if (hardest < nextTier.minGrade) gaps.push(`完攀 V${nextTier.minGrade}`);
  if (sends < nextTier.minSends) gaps.push(`再完攀 ${nextTier.minSends - sends} 条`);
  if (sessCount < nextTier.minSessions) gaps.push(`再爬 ${nextTier.minSessions - sessCount} 场`);

  const nextHint =
    gaps.length > 0
      ? `距离「${nextTier.title}」还差：${gaps.join(' · ')}`
      : `即将晋级「${nextTier.title}」`;

  return {
    tier,
    nextTier,
    progress: Math.min(0.99, Math.max(0.04, progress)),
    nextHint,
    stats: { sessions: sessCount, sends, flashes: t.flashes, hardestSend: t.hardestSend },
  };
}
