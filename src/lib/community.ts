import { normalizeGymName } from './gym';
import {
  decodeSharedSession,
  extractShareTokenFromHash,
  type SharedSession,
} from './shareLink';
import type { BananaMascotKind } from './bananaRank';
import type { Grade, Session } from '@/types';

export type CommunityTab = 'feed' | 'rank' | 'meetup';
export type FeedFilter = 'all' | 'mine' | 'myGyms' | 'video';
export type RankMetric = 'sends' | 'hardest' | 'flashRate';
export type MeetupFilter = 'all' | 'joined' | 'myGyms' | 'beginner';
export type MeetupAccent = 'banana' | 'mint' | 'orange' | 'sky';

export interface CommunityComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
  isMe?: boolean;
}

export interface UserFeedPost {
  id: string;
  sessionId?: string;
  gym: string;
  caption: string;
  tags: string[];
  createdAt: number;
  bestGrade: Grade | null;
  sends: number;
  flashes: number;
}

export interface ImportedBuddyCard {
  id: string;
  nickname: string;
  token: string;
  shared: SharedSession;
  importedAt: number;
}

export interface UserMeetup {
  id: string;
  title: string;
  dateLabel: string;
  gym: string;
  gradeRange: string;
  vibe: string;
  capacity: number;
  accent: MeetupAccent;
  createdAt: number;
}

export interface FeedPost {
  id: string;
  author: string;
  isMe?: boolean;
  isUserPost?: boolean;
  isImportedBuddy?: boolean;
  isDemo?: boolean;
  sessionId?: string;
  sharedCard?: SharedSession;
  mascot: BananaMascotKind;
  rankTitle: string;
  gym: string;
  timeLabel: string;
  bestGrade: Grade | null;
  sends: number;
  flashes: number;
  caption: string;
  tags: string[];
  videoPreview?: {
    title: string;
    duration: string;
    tint: 'banana' | 'coral' | 'sky';
    thumbDataUrl?: string;
  };
  baseLikes: number;
}

export interface RankEntry {
  id: string;
  name: string;
  isMe?: boolean;
  isImportedBuddy?: boolean;
  isDemo?: boolean;
  mascot: BananaMascotKind;
  rankTitle: string;
  homeGym: string;
  sends: number;
  hardest: Grade | null;
  flashRate: number; // 0..100
}

export interface MeetupItem {
  id: string;
  title: string;
  dateLabel: string;
  gym: string;
  gradeRange: string;
  host: string;
  hostMascot: BananaMascotKind;
  vibe: string;
  joinedBase: number;
  capacity: number;
  accent: MeetupAccent;
  isUserCreated?: boolean;
  isDemo?: boolean;
}

export interface CommunityPersistedState {
  version: 1;
  likedIds: Record<string, boolean>;
  joinedIds: Record<string, boolean>;
  commentsByPost: Record<string, CommunityComment[]>;
  userPosts: UserFeedPost[];
  importedCards: ImportedBuddyCard[];
  userMeetups: UserMeetup[];
  hideDemo: boolean;
}

export const COMMUNITY_STORAGE_KEY = 'sendit.community.v1';

export const QUICK_CHEERS: readonly string[] = [
  '太稳了！',
  '求 Beta 🎥',
  '下次一起爬！',
  '这线我也磨过',
];

export const FEED_STYLE_TAGS: readonly string[] = [
  '破级突破',
  '动态跑酷',
  '平衡板',
  '屋檐力量',
  '夜爬打卡',
  '求Beta',
  '萌新进阶',
];

export const MEETUP_TIME_PRESETS: readonly string[] = [
  '今晚 19:30',
  '明晚 19:30',
  '本周六 14:30',
  '本周日 10:30',
];

export const MEETUP_GRADE_PRESETS: readonly string[] = [
  'V0–V2',
  'V1–V3',
  'V2–V5',
  'V4–V7',
  '不限难度',
];

export const DEMO_FEED: readonly FeedPost[] = [
  {
    id: 'buddy-xiaohou',
    author: '阿奇',
    isDemo: true,
    mascot: 'climber',
    rankTitle: '高阶达人',
    gym: '岩时攀岩 望京店',
    timeLabel: '2 小时前',
    bestGrade: 4,
    sends: 6,
    flashes: 2,
    caption: 'B 区新换的蓝点动态太好玩了！第三把终于稳稳抓停大圆点，开心到原地起飞～',
    tags: ['V4 突破', '动态跑酷', '蓝点线'],
    videoPreview: {
      title: 'B 区蓝点 V4 动态完攀片段',
      duration: '0:24',
      tint: 'sky',
    },
    baseLikes: 18,
  },
  {
    id: 'buddy-ayan',
    author: '阿岩',
    isDemo: true,
    mascot: 'warrior',
    rankTitle: '硬核主力',
    gym: '香蕉攀岩 杭州来福士店',
    timeLabel: '昨天 21:10',
    bestGrade: 6,
    sends: 9,
    flashes: 4,
    caption: '屋檐区黑标 V6 一遍过！脚法跟上了感觉省了一半指力，欢迎搭子来一起拆线。',
    tags: ['V6 FLASH', '屋檐力量', '夜爬'],
    videoPreview: {
      title: '屋檐黑标 V6 一遍过实录',
      duration: '0:31',
      tint: 'coral',
    },
    baseLikes: 31,
  },
  {
    id: 'buddy-mango',
    author: '闪电芒',
    isDemo: true,
    mascot: 'baby',
    rankTitle: '进阶玩家',
    gym: '岩舞空间 万象天地店',
    timeLabel: '2 天前',
    bestGrade: 2,
    sends: 5,
    flashes: 3,
    caption: '新手第二周！一口气连刷 5 条绿标 V2，学会重心贴墙之后轻松太多了，快乐上墙！',
    tags: ['萌新进阶', '连刷 5 条', '平衡板'],
    baseLikes: 14,
  },
];

export const DEMO_BUDDIES_RANK: readonly RankEntry[] = [
  {
    id: 'rank-ayan',
    name: '阿岩',
    isDemo: true,
    mascot: 'warrior',
    rankTitle: '硬核主力',
    homeGym: '香蕉攀岩 杭州来福士店',
    sends: 54,
    hardest: 6,
    flashRate: 41,
  },
  {
    id: 'rank-xiaohou',
    name: '阿奇',
    isDemo: true,
    mascot: 'climber',
    rankTitle: '高阶达人',
    homeGym: '岩时攀岩 望京店',
    sends: 32,
    hardest: 4,
    flashRate: 34,
  },
  {
    id: 'rank-dalihou',
    name: '大力猴',
    isDemo: true,
    mascot: 'climber',
    rankTitle: '高阶达人',
    homeGym: '野猫岩舍',
    sends: 26,
    hardest: 5,
    flashRate: 28,
  },
  {
    id: 'rank-mango',
    name: '闪电芒',
    isDemo: true,
    mascot: 'baby',
    rankTitle: '进阶玩家',
    homeGym: '岩舞空间 万象天地店',
    sends: 12,
    hardest: 2,
    flashRate: 45,
  },
];

export const DEMO_MEETUPS: readonly MeetupItem[] = [
  {
    id: 'meetup-sat-yanshi',
    title: '周六午后快乐刷线局',
    dateLabel: '本周六 14:30',
    gym: '岩时攀岩 望京店',
    gradeRange: 'V2–V5',
    host: '阿奇',
    hostMascot: 'climber',
    vibe: '互相拍 Beta · 轻松氛围',
    joinedBase: 3,
    capacity: 6,
    accent: 'banana',
    isDemo: true,
  },
  {
    id: 'meetup-fri-banana',
    title: '周五下班夜爬拆红点',
    dateLabel: '本周五 19:30',
    gym: '香蕉攀岩 杭州来福士店',
    gradeRange: 'V4–V7',
    host: '阿岩',
    hostMascot: 'warrior',
    vibe: '死磕难点 · 指力拉满',
    joinedBase: 4,
    capacity: 6,
    accent: 'orange',
    isDemo: true,
  },
  {
    id: 'meetup-sun-yanwu',
    title: '周日新手友好局',
    dateLabel: '本周日 10:30',
    gym: '岩舞空间 万象天地店',
    gradeRange: 'V0–V3',
    host: '闪电芒',
    hostMascot: 'baby',
    vibe: '新手友好 · 免费互相拍视频',
    joinedBase: 2,
    capacity: 5,
    accent: 'mint',
    isDemo: true,
  },
  {
    id: 'meetup-wed-cat',
    title: '周三晚平衡板摸鱼局',
    dateLabel: '下周三 20:00',
    gym: '野猫岩舍',
    gradeRange: 'V1–V4',
    host: '大力猴',
    hostMascot: 'climber',
    vibe: '平衡脚法 · 爬完喝冰饮',
    joinedBase: 3,
    capacity: 5,
    accent: 'sky',
    isDemo: true,
  },
];

export function emptyCommunityState(): CommunityPersistedState {
  return {
    version: 1,
    likedIds: {},
    joinedIds: {},
    commentsByPost: {},
    userPosts: [],
    importedCards: [],
    userMeetups: [],
    hideDemo: false,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function toBoolMap(raw: unknown): Record<string, boolean> {
  if (!isRecord(raw)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === true) out[k] = true;
  }
  return out;
}

/** 读取并容错恢复本机社区互动状态；损坏数据自动回落为空状态，永不抛错。 */
export function loadCommunityState(
  storage?: Pick<Storage, 'getItem'> | null,
): CommunityPersistedState {
  const store = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage;
  if (!store) return emptyCommunityState();

  let rawText: string | null = null;
  try {
    rawText = store.getItem(COMMUNITY_STORAGE_KEY);
  } catch {
    return emptyCommunityState();
  }
  if (!rawText) return emptyCommunityState();

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return emptyCommunityState();
  }
  if (!isRecord(parsed) || parsed.version !== 1) return emptyCommunityState();

  const commentsByPost: Record<string, CommunityComment[]> = {};
  if (isRecord(parsed.commentsByPost)) {
    for (const [postId, list] of Object.entries(parsed.commentsByPost)) {
      if (!Array.isArray(list)) continue;
      const valid = list
        .filter(
          (item): item is CommunityComment =>
            isRecord(item)
            && typeof item.id === 'string'
            && typeof item.author === 'string'
            && typeof item.text === 'string'
            && item.text.trim().length > 0
            && typeof item.createdAt === 'number',
        )
        .slice(-30);
      if (valid.length > 0) commentsByPost[postId] = valid;
    }
  }

  const userPosts: UserFeedPost[] = Array.isArray(parsed.userPosts)
    ? parsed.userPosts
        .filter(
          (item): item is UserFeedPost =>
            isRecord(item)
            && typeof item.id === 'string'
            && typeof item.gym === 'string'
            && typeof item.caption === 'string'
            && Array.isArray(item.tags)
            && typeof item.createdAt === 'number',
        )
        .slice(0, 40)
    : [];

  const importedCards: ImportedBuddyCard[] = [];
  if (Array.isArray(parsed.importedCards)) {
    for (const item of parsed.importedCards.slice(0, 30)) {
      if (
        !isRecord(item)
        || typeof item.id !== 'string'
        || typeof item.nickname !== 'string'
        || typeof item.token !== 'string'
        || typeof item.importedAt !== 'number'
      ) {
        continue;
      }
      const decoded = decodeSharedSession(item.token);
      if (!decoded) continue;
      importedCards.push({
        id: item.id,
        nickname: item.nickname.trim().slice(0, 16) || '岩友',
        token: item.token,
        shared: decoded,
        importedAt: item.importedAt,
      });
    }
  }

  const accents = new Set<MeetupAccent>(['banana', 'mint', 'orange', 'sky']);
  const userMeetups: UserMeetup[] = Array.isArray(parsed.userMeetups)
    ? parsed.userMeetups
        .filter(
          (item): item is UserMeetup =>
            isRecord(item)
            && typeof item.id === 'string'
            && typeof item.title === 'string'
            && typeof item.dateLabel === 'string'
            && typeof item.gym === 'string'
            && typeof item.gradeRange === 'string'
            && typeof item.vibe === 'string'
            && typeof item.capacity === 'number'
            && accents.has(item.accent as MeetupAccent)
            && typeof item.createdAt === 'number',
        )
        .slice(0, 20)
    : [];

  return {
    version: 1,
    likedIds: toBoolMap(parsed.likedIds),
    joinedIds: toBoolMap(parsed.joinedIds),
    commentsByPost,
    userPosts,
    importedCards,
    userMeetups,
    hideDemo: parsed.hideDemo === true,
  };
}

export function saveCommunityState(
  state: CommunityPersistedState,
  storage?: Pick<Storage, 'setItem'> | null,
): boolean {
  const store = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage;
  if (!store) return false;
  try {
    store.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * 从任意分享文案、完整 URL、#share=... 片段或裸 token 中提取并校验合法的分享 token。
 * 返回 { token, shared }，无法识别或内容损坏则返回 null。
 */
export function parseBuddyShareInput(
  input: string,
): { token: string; shared: SharedSession } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const candidates: string[] = [];

  // 1. 匹配任意文本中的 #share=TOKEN 或 share=TOKEN
  const hashMatch = trimmed.match(/#?share=([A-Za-z0-9_-]+)/);
  if (hashMatch?.[1]) candidates.push(hashMatch[1]);

  // 2. 使用官方 extractShareTokenFromHash 兜底
  const directHash = extractShareTokenFromHash(trimmed);
  if (directHash && !candidates.includes(directHash)) candidates.push(directHash);

  // 3. 允许直接粘贴裸 base64url token
  if (/^[A-Za-z0-9_-]{12,}$/.test(trimmed) && !candidates.includes(trimmed)) {
    candidates.push(trimmed);
  }

  for (const token of candidates) {
    const shared = decodeSharedSession(token);
    if (shared) return { token, shared };
  }
  return null;
}

export interface SharedCardSummary {
  total: number;
  sends: number;
  flashes: number;
  bestGrade: Grade | null;
  flashRate: number;
  mascot: BananaMascotKind;
  rankTitle: string;
}

/** 汇总搭子分享卡的战绩与对应岩猴形象，用于动态流与排行榜联动。 */
export function summarizeSharedSession(shared: SharedSession): SharedCardSummary {
  let sends = 0;
  let flashes = 0;
  let bestGrade: Grade | null = null;

  for (const c of shared.climbs) {
    if (c.result !== 'project') {
      sends += 1;
      if (c.result === 'flash') flashes += 1;
      if (bestGrade === null || c.grade > bestGrade) bestGrade = c.grade;
    }
  }

  const total = shared.totalClimbs ?? shared.climbs.length;
  const flashRate = shared.climbs.length > 0 ? Math.round((flashes / shared.climbs.length) * 100) : 0;

  let mascot: BananaMascotKind = 'baby';
  let rankTitle = '进阶玩家';
  if ((bestGrade ?? -1) >= 6) {
    mascot = 'warrior';
    rankTitle = bestGrade! >= 8 ? '全能传奇' : '硬核主力';
  } else if ((bestGrade ?? -1) >= 3 || sends >= 8) {
    mascot = 'climber';
    rankTitle = '高阶达人';
  } else if (sends === 0) {
    mascot = 'baby';
    rankTitle = '热身新人';
  }

  return { total, sends, flashes, bestGrade, flashRate, mascot, rankTitle };
}

/** 按选定榜单指标对搭子排行榜排序（保持同分稳定次级排序）。 */
export function sortLeaderboard(entries: readonly RankEntry[], metric: RankMetric): RankEntry[] {
  return [...entries].sort((a, b) => {
    if (metric === 'hardest') {
      return (
        (b.hardest ?? -1) - (a.hardest ?? -1)
        || b.sends - a.sends
        || b.flashRate - a.flashRate
      );
    }
    if (metric === 'flashRate') {
      return (
        b.flashRate - a.flashRate
        || b.sends - a.sends
        || (b.hardest ?? -1) - (a.hardest ?? -1)
      );
    }
    return (
      b.sends - a.sends
      || (b.hardest ?? -1) - (a.hardest ?? -1)
      || b.flashRate - a.flashRate
    );
  });
}

/** 根据当前排名生成一句真实、具体的追赶/领跑激励文案。 */
export function buildCatchUpHint(sorted: readonly RankEntry[], metric: RankMetric): string {
  const myIdx = sorted.findIndex((e) => e.isMe);
  if (myIdx === -1) return '去记下第一条完攀，就能登榜和搭子 PK！';
  const me = sorted[myIdx];

  if (myIdx === 0) {
    if (sorted.length === 1) return '当前榜单只有你一位，导入搭子战绩链接即可开始真实 PK！';
    const next = sorted[1];
    if (metric === 'hardest') {
      return me.hardest !== null
        ? `你以 V${me.hardest} 领跑最高难度榜，继续保持好手感！`
        : '记下一条完攀即可锁定榜首优势！';
    }
    if (metric === 'flashRate') {
      const lead = me.flashRate - next.flashRate;
      return lead > 0
        ? `你以 ${me.flashRate}% 领跑 FLASH 榜，领先「${next.name}」${lead} 个百分点！`
        : `你与「${next.name}」并列 FLASH 榜首，再拿一条一遍过就能独占第一！`;
    }
    const lead = me.sends - next.sends;
    return lead > 0
      ? `你以 ${me.sends} 条完攀位居第 #1，领先「${next.name}」${lead} 条！`
      : `你与「${next.name}」完攀数持平，多爬 1 条就能甩开对手！`;
  }

  const ahead = sorted[myIdx - 1];
  if (metric === 'hardest') {
    if (ahead.hardest === null) return `再完攀 1 条就能超过「${ahead.name}」！`;
    if (me.hardest === null) return `完攀 1 条 V${ahead.hardest} 就能追平「${ahead.name}」升至第 #${myIdx}！`;
    if (ahead.hardest > me.hardest) {
      return `拿下 V${ahead.hardest} 即可追平「${ahead.name}」，冲击第 #${myIdx} 名！`;
    }
    return `难度已追平「${ahead.name}」，再补 ${Math.max(1, ahead.sends - me.sends + 1)} 条完攀就能反超！`;
  }

  if (metric === 'flashRate') {
    const gap = Math.max(1, ahead.flashRate - me.flashRate);
    return `FLASH 率再提升 ${gap}% 就能追平「${ahead.name}」，升至第 #${myIdx} 名！`;
  }

  const gap = Math.max(1, ahead.sends - me.sends + 1);
  return `再完攀 ${gap} 条就能超过「${ahead.name}」，升至第 #${myIdx} 名！`;
}

/** 归一比对某岩馆是否命中用户的常去岩馆集合（支持精确归一与前缀包含匹配）。 */
export function matchesGymSet(gymName: string, myGymKeys: ReadonlySet<string>): boolean {
  if (myGymKeys.size === 0) return false;
  const key = normalizeGymName(gymName);
  if (!key) return false;
  if (myGymKeys.has(key)) return true;
  for (const mine of myGymKeys) {
    if (mine.length >= 2 && (key.includes(mine) || mine.includes(key))) return true;
  }
  return false;
}

/** 判断约攀局是否属于萌新友好（覆盖 V0/V1 或不限难度）。 */
export function isBeginnerMeetup(gradeRange: string): boolean {
  return /V0|V1|不限|萌新/i.test(gradeRange);
}

/** 生成适合直接发微信群 / 小红书的约攀邀约口令。 */
export function buildMeetupInviteText(item: {
  title: string;
  dateLabel: string;
  gym: string;
  gradeRange: string;
  vibe: string;
  host: string;
  count: number;
  capacity: number;
}): string {
  const left = Math.max(0, item.capacity - item.count);
  const spotLine = left > 0 ? `已报 ${item.count}/${item.capacity} 人（还剩 ${left} 位）` : `已满员 ${item.count}/${item.capacity} 人`;
  return [
    `【岩记 · 约攀局】${item.title}`,
    `时间：${item.dateLabel}`,
    `岩馆：${item.gym}`,
    `难度：${item.gradeRange}`,
    `氛围：${item.vibe}`,
    `发起人：${item.host} · ${spotLine}`,
    '一起来上墙，互相拍 Beta！',
  ].join('\n');
}

/** 生成带有免后端 #share= 只读战绩链接的分享文案。 */
export function buildSessionShareText(session: Session, shareUrl: string): string {
  const sends = session.climbs.filter((c) => c.result !== 'project').length;
  const flashes = session.climbs.filter((c) => c.result === 'flash').length;
  let best: Grade | null = null;
  for (const c of session.climbs) {
    if (c.result !== 'project' && (best === null || c.grade > best)) best = c.grade;
  }
  const gym = session.gym?.trim() || '抱石馆';
  const gradePart = best !== null ? `最高 V${best}，` : '';
  const flashPart = flashes > 0 ? `含 ${flashes} 条 FLASH` : `${session.climbs.length} 条尝试`;
  return [
    `我在「${gym}」刚完成一场抱石记录：${gradePart}完攀 ${sends} 条（${flashPart}）！`,
    `点开看我的只读战绩卡（可导入 MiGo 搭子社区一起 PK）：`,
    shareUrl,
  ].join('\n');
}

export function formatRelativeTime(ts: number, now = Date.now()): string {
  const diffMin = Math.max(0, Math.floor((now - ts) / 60_000));
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} 小时前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} 天前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
