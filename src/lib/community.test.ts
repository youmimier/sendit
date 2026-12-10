import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_STORAGE_KEY,
  DEMO_BUDDIES_RANK,
  DEMO_FEED,
  DEMO_MEETUPS,
  buildCatchUpHint,
  buildMeetupInviteText,
  buildSessionShareText,
  emptyCommunityState,
  formatRelativeTime,
  isBeginnerMeetup,
  loadCommunityState,
  matchesGymSet,
  parseBuddyShareInput,
  saveCommunityState,
  sortLeaderboard,
  summarizeSharedSession,
  type RankEntry,
} from './community';
import { buildShareUrl, encodeSharedSession } from './shareLink';
import { normalizeGymName } from './gym';
import type { Session } from '@/types';

function makeSession(overrides?: Partial<Session>): Session {
  return {
    id: 's1',
    date: '2026-12-10',
    startedAt: 1_765_350_000_000,
    endedAt: 1_765_355_400_000,
    gym: '岩时攀岩 望京店',
    note: '今天状态超好',
    climbs: [
      { id: 'c1', sessionId: 's1', grade: 3, attempts: 1, result: 'flash', createdAt: 1 },
      { id: 'c2', sessionId: 's1', grade: 5, attempts: 3, result: 'send', createdAt: 2 },
      { id: 'c3', sessionId: 's1', grade: 6, attempts: 4, result: 'project', createdAt: 3 },
    ],
    ...overrides,
  };
}

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('community persistence', () => {
  it('round-trips likes, joins, comments, user posts, imported cards, and user meetups', () => {
    const storage = makeMemoryStorage();
    const session = makeSession();
    const token = encodeSharedSession(session);
    const parsed = parseBuddyShareInput(token);
    expect(parsed).not.toBeNull();

    const state = {
      ...emptyCommunityState(),
      likedIds: { 'buddy-xiaohou': true },
      joinedIds: { 'meetup-sat-yanshi': true },
      commentsByPost: {
        'buddy-xiaohou': [{ id: 'cm1', author: '我', text: '太稳了！', createdAt: 1000, isMe: true }],
      },
      userPosts: [
        {
          id: 'up1',
          sessionId: 's1',
          gym: '岩时攀岩 望京店',
          caption: '蓝点线拿下',
          tags: ['动态跑酷'],
          createdAt: 2000,
          bestGrade: 5,
          sends: 2,
          flashes: 1,
        },
      ],
      importedCards: [
        {
          id: 'imp1',
          nickname: '搭子老王',
          token,
          shared: parsed!.shared,
          importedAt: 3000,
        },
      ],
      userMeetups: [
        {
          id: 'um1',
          title: '周四晚一起刷 V4',
          dateLabel: '明晚 19:30',
          gym: '岩时攀岩 望京店',
          gradeRange: 'V3–V5',
          vibe: '互相拍视频',
          capacity: 5,
          accent: 'banana' as const,
          createdAt: 4000,
        },
      ],
      hideDemo: true,
    };

    expect(saveCommunityState(state, storage)).toBe(true);
    const loaded = loadCommunityState(storage);
    expect(loaded.likedIds['buddy-xiaohou']).toBe(true);
    expect(loaded.joinedIds['meetup-sat-yanshi']).toBe(true);
    expect(loaded.commentsByPost['buddy-xiaohou']).toHaveLength(1);
    expect(loaded.userPosts).toHaveLength(1);
    expect(loaded.importedCards).toHaveLength(1);
    expect(loaded.importedCards[0].nickname).toBe('搭子老王');
    expect(loaded.userMeetups).toHaveLength(1);
    expect(loaded.hideDemo).toBe(true);
  });

  it('recovers safely from corrupted JSON, wrong version, or broken share tokens', () => {
    const storage = makeMemoryStorage();
    storage.setItem(COMMUNITY_STORAGE_KEY, '{not-valid-json');
    expect(loadCommunityState(storage)).toEqual(emptyCommunityState());

    storage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify({ version: 99, likedIds: { a: true } }));
    expect(loadCommunityState(storage)).toEqual(emptyCommunityState());

    storage.setItem(
      COMMUNITY_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        likedIds: { a: true, b: 'nope' },
        importedCards: [{ id: 'bad', nickname: '坏卡', token: '!!!invalid!!!', importedAt: 1 }],
      }),
    );
    const loaded = loadCommunityState(storage);
    expect(loaded.likedIds).toEqual({ a: true });
    expect(loaded.importedCards).toEqual([]);
  });
});

describe('buddy share-link parsing & summarization', () => {
  it('extracts and decodes a share link embedded in chat copy, URL, hash, or bare token', () => {
    const session = makeSession();
    const url = buildShareUrl(session, 'https://youmimier.github.io', '/sendit/');
    const token = encodeSharedSession(session);
    const chatCopy = buildSessionShareText(session, url);

    for (const input of [chatCopy, url, `#share=${token}`, `share=${token}`, token]) {
      const res = parseBuddyShareInput(input);
      expect(res).not.toBeNull();
      expect(res!.shared.gym).toBe('岩时攀岩 望京店');
      expect(res!.shared.climbs).toHaveLength(3);
    }

    expect(parseBuddyShareInput('')).toBeNull();
    expect(parseBuddyShareInput('随便发的一段没有链接的聊天记录')).toBeNull();
    expect(parseBuddyShareInput('https://example.com/#share=broken_token')).toBeNull();
  });

  it('summarizes shared session stats and derives monkey rank', () => {
    const token = encodeSharedSession(makeSession());
    const parsed = parseBuddyShareInput(token)!;
    const summary = summarizeSharedSession(parsed.shared);
    expect(summary.total).toBe(3);
    expect(summary.sends).toBe(2);
    expect(summary.flashes).toBe(1);
    expect(summary.bestGrade).toBe(5);
    expect(summary.flashRate).toBe(33);
    expect(summary.mascot).toBe('climber');
    expect(summary.rankTitle).toBe('攀墙岩猴');
  });
});

describe('leaderboard sorting & catch-up hints', () => {
  const entries: RankEntry[] = [
    { id: 'me', name: '我', isMe: true, mascot: 'climber', rankTitle: '攀墙岩猴', homeGym: '岩时', sends: 20, hardest: 4, flashRate: 50 },
    { id: 'a', name: '阿岩', mascot: 'warrior', rankTitle: '岩壁猴王', homeGym: '香蕉', sends: 54, hardest: 6, flashRate: 41 },
    { id: 'b', name: '小猴', mascot: 'climber', rankTitle: '攀墙岩猴', homeGym: '岩时', sends: 32, hardest: 4, flashRate: 34 },
  ];

  it('sorts accurately by sends, hardest grade, and flashRate', () => {
    expect(sortLeaderboard(entries, 'sends').map((e) => e.id)).toEqual(['a', 'b', 'me']);
    expect(sortLeaderboard(entries, 'hardest').map((e) => e.id)).toEqual(['a', 'b', 'me']);
    expect(sortLeaderboard(entries, 'flashRate').map((e) => e.id)).toEqual(['me', 'a', 'b']);
  });

  it('generates accurate catch-up and leading hints', () => {
    const bySends = sortLeaderboard(entries, 'sends');
    expect(buildCatchUpHint(bySends, 'sends')).toContain('13 条');
    expect(buildCatchUpHint(bySends, 'sends')).toContain('小猴');

    const byHardest = sortLeaderboard(entries, 'hardest');
    expect(buildCatchUpHint(byHardest, 'hardest')).toContain('已追平');

    const byFlash = sortLeaderboard(entries, 'flashRate');
    expect(buildCatchUpHint(byFlash, 'flashRate')).toContain('领跑 FLASH 榜');
    expect(buildCatchUpHint(byFlash, 'flashRate')).toContain('9 个百分点');
  });
});

describe('filters, invite copy, and brand consistency', () => {
  it('matches normalized and prefix-related gym names', () => {
    const set = new Set([normalizeGymName('岩时攀岩')]);
    expect(matchesGymSet('岩时攀岩 望京店', set)).toBe(true);
    expect(matchesGymSet('香蕉攀岩', set)).toBe(false);
  });

  it('identifies beginner-friendly meetups and builds formatted invite copy', () => {
    expect(isBeginnerMeetup('V0–V3')).toBe(true);
    expect(isBeginnerMeetup('不限难度')).toBe(true);
    expect(isBeginnerMeetup('V4–V7')).toBe(false);

    const text = buildMeetupInviteText({
      title: '周六刷线局',
      dateLabel: '本周六 14:30',
      gym: '岩时攀岩 望京店',
      gradeRange: 'V2–V5',
      vibe: '互相拍 Beta',
      host: '我',
      count: 2,
      capacity: 6,
    });
    expect(text).toContain('【岩记 · 约攀局】周六刷线局');
    expect(text).toContain('还剩 4 位');
  });

  it('formats relative time cleanly', () => {
    const now = 1_765_360_000_000;
    expect(formatRelativeTime(now - 10_000, now)).toBe('刚刚');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 分钟前');
    expect(formatRelativeTime(now - 3 * 3600_000, now)).toBe('3 小时前');
    expect(formatRelativeTime(now - 2 * 86400_000, now)).toBe('2 天前');
  });

  it('uses unified monkey-themed demo names with zero banana buddy residuals', () => {
    const allNames = [
      ...DEMO_FEED.map((p) => p.author),
      ...DEMO_BUDDIES_RANK.map((r) => r.name),
      ...DEMO_MEETUPS.map((m) => m.host),
    ];
    for (const name of allNames) {
      expect(name).not.toContain('蕉');
    }
  });
});
