import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { totals } from '@/lib/stats';
import { computeBananaRank, type BananaMascotKind } from '@/lib/bananaRank';
import { groupGymNames, normalizeGymName } from '@/lib/gym';
import { findGymInDirectory } from '@/lib/gymDirectory';
import { weekdayCn } from '@/lib/date';
import { buildShareUrl, type SharedSession } from '@/lib/shareLink';
import {
  DEMO_BUDDIES_RANK,
  DEMO_FEED,
  DEMO_MEETUPS,
  QUICK_CHEERS,
  buildCatchUpHint,
  buildMeetupInviteText,
  buildSessionShareText,
  formatRelativeTime,
  isBeginnerMeetup,
  loadCommunityState,
  matchesGymSet,
  saveCommunityState,
  sortLeaderboard,
  summarizeSharedSession,
  type CommunityComment,
  type CommunityPersistedState,
  type CommunityTab,
  type FeedFilter,
  type FeedPost,
  type MeetupFilter,
  type MeetupItem,
  type RankEntry,
  type RankMetric,
  type UserFeedPost,
  type UserMeetup,
} from '@/lib/community';
import type { Grade, Session } from '@/types';
import {
  BabyBanana,
  BuddyBananas,
  Card,
  ClimberBanana,
  SegmentedControl,
  WarriorBanana,
  haptic,
  useToast,
} from '@/ui';
import {
  CreateMeetupSheet,
  ImportBuddySheet,
  PublishPostSheet,
} from './CommunitySheets';
import s from './Community.module.css';

const SharedSessionSheet = lazy(() => import('@/features/share/SharedSessionSheet'));

function MascotAvatar({ kind, size = 40 }: { kind: BananaMascotKind; size?: number }) {
  if (kind === 'warrior') return <WarriorBanana size={size} />;
  if (kind === 'climber') return <ClimberBanana size={size} />;
  return <BabyBanana size={size} />;
}

function sessionBest(session: Session): Grade | null {
  let best: Grade | null = null;
  for (const c of session.climbs) {
    if (c.result !== 'project' && (best === null || c.grade > best)) best = c.grade;
  }
  return best;
}

function formatDateShort(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d} ${weekdayCn(dateStr)}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const uid = (p: string) =>
  `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const BackIcon = (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
    <path
      d="M10 3.5L5.5 8L10 12.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <path
      d="M10 16.5s-6.2-3.9-6.2-8.2A3.6 3.6 0 0 1 10 5.7a3.6 3.6 0 0 1 6.2 2.6c0 4.3-6.2 8.2-6.2 8.2Z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
  </svg>
);

const CommentIcon = (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <path
      d="M4.2 14.2 3.5 17l3.2-.8a7.4 7.4 0 0 0 3.3.8c4 0 7-2.7 7-6.2S14 4.5 10 4.5 3 7.2 3 10.8c0 1.3.4 2.5 1.2 3.4Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

const ShareIcon = (
  <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
    <path
      d="M10 3.5v8.8M6.6 6.8 10 3.4l3.4 3.4M4.5 11.8v3.4a1.3 1.3 0 0 0 1.3 1.3h8.4a1.3 1.3 0 0 0 1.3-1.3v-3.4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const PlayIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <path d="M8.5 6.8v10.4L17.5 12 8.5 6.8Z" fill="currentColor" />
  </svg>
);

const METRIC_LABELS: Record<RankMetric, string> = {
  sends: '完攀榜',
  hardest: '难度榜',
  flashRate: 'FLASH 榜',
};

export default function CommunityPage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState<CommunityTab>('feed');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [rankMetric, setRankMetric] = useState<RankMetric>('sends');
  const [selectedGymKey, setSelectedGymKey] = useState<string | null>(null);
  const [meetupFilter, setMeetupFilter] = useState<MeetupFilter>('all');

  const [commState, setCommState] = useState<CommunityPersistedState>(() => loadCommunityState());
  const [popId, setPopId] = useState<string | null>(null);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const [publishOpen, setPublishOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [createMeetupOpen, setCreateMeetupOpen] = useState(false);
  const [inspectShared, setInspectShared] = useState<SharedSession | null>(null);

  useEffect(() => {
    saveCommunityState(commState);
  }, [commState]);

  const allStat = useMemo(() => totals(sessions), [sessions]);
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);

  const sessionMap = useMemo(
    () => new Map(sessions.map((sess) => [sess.id, sess])),
    [sessions],
  );

  // 汇总本机真实岩馆数据（使用 normalizeGymName / groupGymNames）
  const localGyms = useMemo(() => {
    const rawNames = sessions.map((x) => x.gym ?? '').filter(Boolean);
    const groups = groupGymNames(rawNames);
    const displayMap = new Map(groups.map((g) => [g.key, g.display]));

    const map = new Map<
      string,
      {
        key: string;
        name: string;
        sessions: number;
        sends: number;
        best: Grade | null;
        cityName?: string;
      }
    >();

    for (const sess of sessions) {
      const raw = (sess.gym ?? '').trim() || '常去岩馆';
      const key = normalizeGymName(raw) || raw;
      const display = displayMap.get(key) ?? raw;
      const dir = findGymInDirectory(display);
      const cur = map.get(key) ?? {
        key,
        name: display,
        sessions: 0,
        sends: 0,
        best: null,
        cityName: dir?.cityName,
      };
      cur.sessions += 1;
      for (const c of sess.climbs) {
        if (c.result !== 'project') {
          cur.sends += 1;
          if (cur.best === null || c.grade > cur.best) cur.best = c.grade;
        }
      }
      map.set(key, cur);
    }

    return [...map.values()].sort((a, b) => b.sessions - a.sessions || b.sends - a.sends);
  }, [sessions]);

  const myGymKeySet = useMemo(() => new Set(localGyms.map((g) => g.key)), [localGyms]);
  const defaultGym = localGyms[0]?.name ?? '';

  // 组装动态流：手动发布的动态 + 自动最新一场 + 导入的真实搭子卡 + （可选）演示搭子
  const allFeedPosts = useMemo<FeedPost[]>(() => {
    const list: FeedPost[] = [];
    const postedSessionIds = new Set<string>();

    for (const up of commState.userPosts) {
      if (up.sessionId) postedSessionIds.add(up.sessionId);
      const vid = up.sessionId ? videos.find((v) => v.sessionId === up.sessionId) : undefined;
      list.push({
        id: up.id,
        author: '我',
        isMe: true,
        isUserPost: true,
        sessionId: up.sessionId,
        mascot: rank.tier.mascot,
        rankTitle: rank.tier.title,
        gym: up.gym,
        timeLabel: formatRelativeTime(up.createdAt),
        bestGrade: up.bestGrade,
        sends: up.sends,
        flashes: up.flashes,
        caption: up.caption,
        tags: up.tags,
        videoPreview: vid
          ? {
              title: '本场攀岩视频记录',
              duration: vid.durationSec
                ? `0:${String(Math.round(vid.durationSec)).padStart(2, '0')}`
                : '视频',
              tint: 'banana',
              thumbDataUrl: vid.thumbDataUrl,
            }
          : undefined,
        baseLikes: 0,
      });
    }

    const latest = sessions[0];
    if (latest && !postedSessionIds.has(latest.id)) {
      const sends = latest.climbs.filter((c) => c.result !== 'project').length;
      const flashes = latest.climbs.filter((c) => c.result === 'flash').length;
      const best = sessionBest(latest);
      const latestVid = videos.find((v) => v.sessionId === latest.id);

      list.push({
        id: `me-${latest.id}`,
        author: '我',
        isMe: true,
        sessionId: latest.id,
        mascot: rank.tier.mascot,
        rankTitle: rank.tier.title,
        gym: latest.gym ?? '抱石馆',
        timeLabel: formatDateShort(latest.date),
        bestGrade: best,
        sends,
        flashes,
        caption:
          latest.note?.trim() ||
          `刚在 ${latest.gym ?? '岩馆'} 完成了 ${latest.climbs.length} 条尝试，拿下 ${sends} 条完攀${
            flashes > 0 ? `（含 ${flashes} 条 FLASH）` : ''
          }！`,
        tags: [
          best !== null ? `最高 V${best}` : '热身打卡',
          `${sends} 完攀`,
          ...(flashes > 0 ? [`${flashes} FLASH`] : []),
        ],
        videoPreview: latestVid
          ? {
              title: '本场攀岩视频记录',
              duration: latestVid.durationSec
                ? `0:${String(Math.round(latestVid.durationSec)).padStart(2, '0')}`
                : '视频',
              tint: 'banana',
              thumbDataUrl: latestVid.thumbDataUrl,
            }
          : undefined,
        baseLikes: 6,
      });
    }

    for (const card of commState.importedCards) {
      const sum = summarizeSharedSession(card.shared);
      list.push({
        id: card.id,
        author: card.nickname,
        isImportedBuddy: true,
        sharedCard: card.shared,
        mascot: sum.mascot,
        rankTitle: sum.rankTitle,
        gym: card.shared.gym || '抱石馆',
        timeLabel: `${formatDateShort(card.shared.date)} · 战绩导入`,
        bestGrade: sum.bestGrade,
        sends: sum.sends,
        flashes: sum.flashes,
        caption:
          card.shared.note?.trim() ||
          `分享了一场 ${sum.total} 条线路记录：完攀 ${sum.sends} 条${
            sum.flashes > 0 ? `，其中 ${sum.flashes} 条一遍 FLASH` : ''
          }！`,
        tags: [
          sum.bestGrade !== null ? `最高 V${sum.bestGrade}` : '打卡记录',
          `${sum.sends} 完攀`,
          ...(sum.flashes > 0 ? [`${sum.flashes} FLASH`] : []),
        ],
        baseLikes: 1,
      });
    }

    if (!commState.hideDemo) {
      list.push(...DEMO_FEED);
    }

    return list;
  }, [commState.userPosts, commState.importedCards, commState.hideDemo, sessions, videos, rank.tier]);

  const visibleFeed = useMemo(() => {
    if (feedFilter === 'mine') return allFeedPosts.filter((p) => p.isMe);
    if (feedFilter === 'video') return allFeedPosts.filter((p) => Boolean(p.videoPreview));
    if (feedFilter === 'myGyms') {
      return allFeedPosts.filter((p) => matchesGymSet(p.gym, myGymKeySet));
    }
    return allFeedPosts;
  }, [allFeedPosts, feedFilter, myGymKeySet]);

  // 真实本机数据 + 导入的真实搭子 + （可选）演示搭子，按当前指标排序
  const leaderboard = useMemo<RankEntry[]>(() => {
    const myEntry: RankEntry = {
      id: 'rank-me',
      name: '我',
      isMe: true,
      mascot: rank.tier.mascot,
      rankTitle: rank.tier.title,
      homeGym: localGyms[0]?.name ?? '待打卡岩馆',
      sends: allStat.sends,
      hardest: allStat.hardestSend,
      flashRate: allStat.climbs > 0 ? Math.round(allStat.flashRate * 100) : 0,
    };

    const importedEntries: RankEntry[] = commState.importedCards.map((card) => {
      const sum = summarizeSharedSession(card.shared);
      return {
        id: `rank-${card.id}`,
        name: card.nickname,
        isImportedBuddy: true,
        mascot: sum.mascot,
        rankTitle: sum.rankTitle,
        homeGym: card.shared.gym || '抱石馆',
        sends: sum.sends,
        hardest: sum.bestGrade,
        flashRate: sum.flashRate,
      };
    });

    const rawList: RankEntry[] = [
      myEntry,
      ...importedEntries,
      ...(commState.hideDemo ? [] : DEMO_BUDDIES_RANK),
    ];

    const filtered = selectedGymKey
      ? rawList.filter((entry) => entry.isMe || matchesGymSet(entry.homeGym, new Set([selectedGymKey])))
      : rawList;

    return sortLeaderboard(filtered, rankMetric);
  }, [allStat, rank.tier, localGyms, commState.importedCards, commState.hideDemo, selectedGymKey, rankMetric]);

  const topSends = Math.max(1, ...leaderboard.map((e) => e.sends));
  const topHardest = Math.max(1, ...leaderboard.map((e) => (e.hardest ?? 0) + 1));
  const topFlash = Math.max(1, ...leaderboard.map((e) => e.flashRate));
  const leader = leaderboard[0];
  const meRow = leaderboard.find((e) => e.isMe) ?? leaderboard[0];
  const myRankPos = Math.max(1, leaderboard.findIndex((e) => e.isMe) + 1);
  const catchUpHint = useMemo(
    () => buildCatchUpHint(leaderboard, rankMetric),
    [leaderboard, rankMetric],
  );

  // 合并自己发起的约攀局 + （可选）演示约攀局
  const allMeetups = useMemo<MeetupItem[]>(() => {
    const mine: MeetupItem[] = commState.userMeetups.map((m) => ({
      id: m.id,
      title: m.title,
      dateLabel: m.dateLabel,
      gym: m.gym,
      gradeRange: m.gradeRange,
      host: '我',
      hostMascot: rank.tier.mascot,
      vibe: m.vibe,
      joinedBase: 1,
      capacity: m.capacity,
      accent: m.accent,
      isUserCreated: true,
    }));
    return commState.hideDemo ? mine : [...mine, ...DEMO_MEETUPS];
  }, [commState.userMeetups, commState.hideDemo, rank.tier.mascot]);

  const visibleMeetups = useMemo(() => {
    if (meetupFilter === 'joined') {
      return allMeetups.filter((m) => m.isUserCreated || Boolean(commState.joinedIds[m.id]));
    }
    if (meetupFilter === 'myGyms') {
      return allMeetups.filter((m) => matchesGymSet(m.gym, myGymKeySet));
    }
    if (meetupFilter === 'beginner') {
      return allMeetups.filter((m) => isBeginnerMeetup(m.gradeRange));
    }
    return allMeetups;
  }, [allMeetups, meetupFilter, commState.joinedIds, myGymKeySet]);

  const toggleHideDemo = () => {
    haptic('light');
    setCommState((prev) => {
      const next = !prev.hideDemo;
      toast(next ? '已隐藏演示搭子，只看真实记录与导入搭子' : '已恢复显示演示搭子', {
        tone: 'neutral',
      });
      return { ...prev, hideDemo: next };
    });
  };

  const toggleLike = (id: string) => {
    haptic('light');
    setCommState((prev) => {
      const nextOn = !prev.likedIds[id];
      if (nextOn) {
        setPopId(id);
        window.setTimeout(() => setPopId((cur) => (cur === id ? null : cur)), 360);
      }
      return { ...prev, likedIds: { ...prev.likedIds, [id]: nextOn } };
    });
  };

  const addComment = (postId: string, rawText: string) => {
    const text = rawText.trim().slice(0, 80);
    if (!text) return;
    haptic('light');
    const comment: CommunityComment = {
      id: uid('cm'),
      author: '我',
      text,
      createdAt: Date.now(),
      isMe: true,
    };
    setCommState((prev) => ({
      ...prev,
      commentsByPost: {
        ...prev.commentsByPost,
        [postId]: [...(prev.commentsByPost[postId] ?? []), comment].slice(-30),
      },
    }));
    setCommentDraft('');
    toast('已送上加油短评', { tone: 'neutral' });
  };

  const handlePublishPost = (draft: Omit<UserFeedPost, 'id' | 'createdAt'>) => {
    const nextPost: UserFeedPost = {
      ...draft,
      id: uid('up'),
      createdAt: Date.now(),
    };
    setCommState((prev) => ({
      ...prev,
      userPosts: [nextPost, ...prev.userPosts].slice(0, 40),
    }));
    setTab('feed');
    setFeedFilter('all');
    toast('动态已发布到 MiGo 搭子社区', { tone: 'flash' });
  };

  const handleDeleteUserPost = (id: string) => {
    haptic('light');
    setCommState((prev) => ({
      ...prev,
      userPosts: prev.userPosts.filter((p) => p.id !== id),
    }));
    toast('已删除该条动态', { tone: 'neutral' });
  };

  const handleImportBuddy = (payload: {
    nickname: string;
    token: string;
    shared: SharedSession;
  }) => {
    const nextCard = {
      id: uid('imp'),
      nickname: payload.nickname,
      token: payload.token,
      shared: payload.shared,
      importedAt: Date.now(),
    };
    setCommState((prev) => ({
      ...prev,
      importedCards: [
        nextCard,
        ...prev.importedCards.filter((c) => c.token !== payload.token),
      ].slice(0, 30),
    }));
    toast(`已导入「${payload.nickname}」的战绩，快去动态和排行榜看看！`, { tone: 'flash' });
  };

  const handleRemoveImportedCard = (id: string) => {
    haptic('light');
    setCommState((prev) => ({
      ...prev,
      importedCards: prev.importedCards.filter((c) => c.id !== id),
    }));
    toast('已移除该导入的搭子战绩', { tone: 'neutral' });
  };

  const handleShareSessionPost = async (sessionId: string) => {
    const sess = sessionMap.get(sessionId);
    if (!sess) return;
    haptic('light');
    const url = buildShareUrl(sess);
    const text = buildSessionShareText(sess, url);
    const ok = await copyText(text);
    toast(
      ok ? '已复制战绩分享文案，发给搭子可直接导入 PK' : '复制受限，可进入场次详情生成海报',
      { tone: ok ? 'paper' : 'neutral' },
    );
  };

  const handleCreateMeetup = (draft: Omit<UserMeetup, 'id' | 'createdAt'>) => {
    const nextMeetup: UserMeetup = {
      ...draft,
      id: uid('um'),
      createdAt: Date.now(),
    };
    setCommState((prev) => ({
      ...prev,
      userMeetups: [nextMeetup, ...prev.userMeetups].slice(0, 20),
    }));
    setTab('meetup');
    setMeetupFilter('all');
    toast(`已发起「${nextMeetup.title}」，点「复制口令」发群拉人吧！`, { tone: 'flash' });
  };

  const handleDeleteUserMeetup = (id: string) => {
    haptic('light');
    setCommState((prev) => ({
      ...prev,
      userMeetups: prev.userMeetups.filter((m) => m.id !== id),
    }));
    toast('已取消你发起的约攀局', { tone: 'neutral' });
  };

  const toggleJoin = (item: MeetupItem) => {
    if (item.isUserCreated) return;
    const already = Boolean(commState.joinedIds[item.id]);
    const currentCount = item.joinedBase + (already ? 1 : 0);
    if (!already && currentCount >= item.capacity) {
      haptic('light');
      toast('这一局已经满员啦，试试自己发起一场或看看其他局！', { tone: 'neutral' });
      return;
    }

    if (!already) {
      haptic('success');
      setCommState((prev) => ({ ...prev, joinedIds: { ...prev.joinedIds, [item.id]: true } }));
      toast(`已上车！${item.dateLabel} · ${item.gym}见`, { tone: 'flash' });
    } else {
      haptic('light');
      setCommState((prev) => ({ ...prev, joinedIds: { ...prev.joinedIds, [item.id]: false } }));
      toast(`已取消「${item.title}」报名`, { tone: 'neutral' });
    }
  };

  const copyMeetupInvite = async (item: MeetupItem, count: number) => {
    haptic('light');
    const text = buildMeetupInviteText({
      title: item.title,
      dateLabel: item.dateLabel,
      gym: item.gym,
      gradeRange: item.gradeRange,
      vibe: item.vibe,
      host: item.host,
      count,
      capacity: item.capacity,
    });
    const ok = await copyText(text);
    toast(ok ? '约攀邀约口令已复制，快发给微信/小红书搭子！' : '复制受限，请稍后重试', {
      tone: ok ? 'paper' : 'neutral',
    });
  };

  const onVideoTap = (post: FeedPost) => {
    haptic('light');
    if (post.isMe) {
      navigate('/videos');
      return;
    }
    toast('演示搭子片段 · 你的真实 Beta 视频可在「视频相册」管理', { tone: 'neutral' });
  };

  const metricBarPct = (entry: RankEntry): number => {
    if (rankMetric === 'hardest') {
      return Math.max(10, Math.round((((entry.hardest ?? 0) + 1) / topHardest) * 100));
    }
    if (rankMetric === 'flashRate') {
      return Math.max(10, Math.round((entry.flashRate / topFlash) * 100));
    }
    return Math.max(10, Math.round((entry.sends / topSends) * 100));
  };

  const metricValueLabel = (entry: RankEntry): string => {
    if (rankMetric === 'hardest') return entry.hardest !== null ? `V${entry.hardest}` : '—';
    if (rankMetric === 'flashRate') return `${entry.flashRate}%`;
    return `${entry.sends} 条`;
  };

  return (
    <div className={s.page}>
      {/* ---------- 顶部栏与品牌标题 ---------- */}
      <header className={s.header}>
        <div className={s.topRow}>
          <button
            type="button"
            className={s.backBtn}
            onClick={() => {
              haptic('light');
              if (window.history.length > 1) navigate(-1);
              else navigate('/');
            }}
          >
            {BackIcon}
            <span>返回</span>
          </button>

          <button
            type="button"
            className={`${s.modeToggle} ${commState.hideDemo ? s.modeToggleReal : ''}`}
            aria-pressed={commState.hideDemo}
            onClick={toggleHideDemo}
          >
            {commState.hideDemo ? '仅看真实搭子' : '含演示搭子 · 点此切换'}
          </button>
        </div>
        <h1 className={s.title}>MiGo 搭子社区</h1>
      </header>

      {/* ---------- 顶部 MiGo 搭子横幅卡 ---------- */}
      <section className={s.heroBanner} aria-label="MiGo 搭子社区说明">
        <div className={s.heroCopy}>
          <span className={s.heroKicker}>MIGO BUDDIES · 免后端直连</span>
          <h2 className={s.heroTitle}>找个搭子，一起开练</h2>
          <p className={s.heroSub}>
            互动与约练本地持久保存；粘贴搭子 #share= 战绩链接即可真实入榜 PK。
          </p>
        </div>
        <div className={s.heroArt} aria-hidden="true">
          <BuddyBananas size={108} floating />
        </div>
      </section>

      {/* ---------- 顶部 3 快捷操作条 ---------- */}
      <div className={s.quickActions} role="group" aria-label="社区快捷操作">
        <button
          type="button"
          className={`${s.quickBtn} ${s.quickBtnPrimary}`}
          onClick={() => {
            haptic('light');
            setPublishOpen(true);
          }}
        >
          <span>晒战绩</span>
        </button>
        <button
          type="button"
          className={s.quickBtn}
          onClick={() => {
            haptic('light');
            setImportOpen(true);
          }}
        >
          <span>导入搭子卡</span>
        </button>
        <button
          type="button"
          className={s.quickBtn}
          onClick={() => {
            haptic('light');
            setCreateMeetupOpen(true);
          }}
        >
          <span>+ 发起约攀</span>
        </button>
      </div>

      {/* ---------- 3 个滑动胶囊 Tab ---------- */}
      <SegmentedControl<CommunityTab>
        label="搭子社区频道"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'feed', label: `搭子动态 (${allFeedPosts.length})` },
          { value: 'rank', label: `岩馆排行` },
          { value: 'meetup', label: `约攀广场 (${allMeetups.length})` },
        ]}
      />

      {/* ========== Tab 1 · 搭子动态 ========== */}
      {tab === 'feed' && (
        <section className={s.list} aria-label="搭子动态">
          <div className={s.filterRow} role="tablist" aria-label="动态筛选">
            {(
              [
                { value: 'all', label: '全部动态' },
                { value: 'mine', label: '只看我的' },
                { value: 'myGyms', label: '我的常去馆' },
                { value: 'video', label: '含 Beta 视频' },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={feedFilter === f.value}
                className={`${s.filterPill} ${feedFilter === f.value ? s.filterPillOn : ''}`}
                onClick={() => {
                  haptic('light');
                  setFeedFilter(f.value);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleFeed.length === 0 ? (
            <Card variant="raised" pad="md" className={s.emptyCard}>
              <p className={s.emptyTitle}>当前筛选下还没有动态</p>
              <p className={s.emptySub}>
                可以发一条自己的爬墙战绩，或导入搭子发来的 #share= 战绩链接。
              </p>
              <div className={s.emptyActions}>
                <button
                  type="button"
                  className={s.emptyBtnPrimary}
                  onClick={() => {
                    haptic('light');
                    setPublishOpen(true);
                  }}
                >
                  发一条动态
                </button>
                <button
                  type="button"
                  className={s.emptyBtnGhost}
                  onClick={() => {
                    haptic('light');
                    setFeedFilter('all');
                  }}
                >
                  查看全部
                </button>
              </div>
            </Card>
          ) : (
            visibleFeed.map((post) => {
              const liked = Boolean(commState.likedIds[post.id]);
              const likeCount = post.baseLikes + (liked ? 1 : 0);
              const popping = popId === post.id;
              const comments = commState.commentsByPost[post.id] ?? [];
              const commentsOpen = openCommentsId === post.id;

              return (
                <Card
                  key={post.id}
                  variant="raised"
                  pad="md"
                  className={`${s.feedCard} ${post.isMe ? s.feedCardMe : ''} ${
                    post.isImportedBuddy ? s.feedCardReal : ''
                  }`}
                >
                  <div className={s.feedHead}>
                    <span className={s.avatarWrap} aria-hidden="true">
                      <MascotAvatar kind={post.mascot} size={42} />
                    </span>
                    <div className={s.authorMeta}>
                      <div className={s.authorRow}>
                        <span className={s.authorName}>{post.author}</span>
                        {post.isMe && <span className={s.myBadge}>MY</span>}
                        {post.isImportedBuddy && <span className={s.realBadge}>真实搭子</span>}
                        {post.isDemo && <span className={s.demoBadge}>示例</span>}
                        <span className={s.rankChip}>{post.rankTitle}</span>
                      </div>
                      <p className={s.postMeta}>
                        <span>{post.gym}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.timeLabel}</span>
                      </p>
                    </div>
                    {post.bestGrade !== null && (
                      <span className={s.gradeChip}>V{post.bestGrade}</span>
                    )}
                  </div>

                  <p className={s.feedCaption}>{post.caption}</p>

                  {post.sharedCard && (
                    <button
                      type="button"
                      className={s.sharedCardBanner}
                      onClick={() => {
                        haptic('light');
                        setInspectShared(post.sharedCard!);
                      }}
                    >
                      <span className={s.sharedCardCopy}>
                        <strong>搭子只读战绩卡</strong>
                        <span>
                          查看 {post.sharedCard.climbs.length} 条完整线路明细与难度分布
                        </span>
                      </span>
                      <span className={s.sharedCardGo}>打开 →</span>
                    </button>
                  )}

                  {post.videoPreview && (
                    <button
                      type="button"
                      className={`${s.videoCard} ${s[`vid_${post.videoPreview.tint}`]}`}
                      onClick={() => onVideoTap(post)}
                    >
                      {post.videoPreview.thumbDataUrl ? (
                        <img
                          src={post.videoPreview.thumbDataUrl}
                          alt={post.videoPreview.title}
                          className={s.videoThumb}
                        />
                      ) : (
                        <div className={s.videoArtBg} aria-hidden="true">
                          <span className={s.vidHoldA} />
                          <span className={s.vidHoldB} />
                          <span className={s.vidHoldC} />
                        </div>
                      )}
                      <span className={s.playOrb} aria-hidden="true">
                        {PlayIcon}
                      </span>
                      <div className={s.videoFoot}>
                        <span className={s.videoTitle}>{post.videoPreview.title}</span>
                        <span className={s.videoDur}>{post.videoPreview.duration}</span>
                      </div>
                    </button>
                  )}

                  <div className={s.feedFooter}>
                    <div className={s.tagRow}>
                      {post.tags.map((t) => (
                        <span key={t} className={s.miniTag}>
                          #{t}
                        </span>
                      ))}
                    </div>

                    <div className={s.actionGroup}>
                      {post.isMe && post.sessionId && sessionMap.has(post.sessionId) && (
                        <button
                          type="button"
                          className={s.iconPillBtn}
                          aria-label="复制本场战绩链接发给搭子"
                          onClick={() => void handleShareSessionPost(post.sessionId!)}
                        >
                          {ShareIcon}
                          <span>发搭子</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className={`${s.iconPillBtn} ${commentsOpen ? s.iconPillBtnOn : ''}`}
                        aria-expanded={commentsOpen}
                        aria-label={`短评与加油，当前 ${comments.length} 条`}
                        onClick={() => {
                          haptic('light');
                          setOpenCommentsId((cur) => (cur === post.id ? null : post.id));
                          setCommentDraft('');
                        }}
                      >
                        {CommentIcon}
                        <span>{comments.length > 0 ? comments.length : '加油'}</span>
                      </button>

                      <button
                        type="button"
                        className={`${s.likeBtn} ${liked ? s.likeBtnOn : ''} ${
                          popping ? s.likeBtnPop : ''
                        }`}
                        aria-pressed={liked}
                        aria-label={`${liked ? '取消点赞' : '给' + post.author + '点赞'}，当前 ${likeCount}`}
                        onClick={() => toggleLike(post.id)}
                      >
                        <span className={s.heartIcon}>
                          <HeartIcon filled={liked} />
                        </span>
                        <span className={s.likeNum}>{likeCount}</span>
                      </button>
                    </div>
                  </div>

                  {(post.isUserPost || post.isImportedBuddy) && (
                    <div className={s.manageRow}>
                      <span className={s.manageHint}>
                        {post.isUserPost ? '我发布的动态 · 仅存本机' : '通过 #share= 链接导入'}
                      </span>
                      <button
                        type="button"
                        className={s.deleteLink}
                        onClick={() =>
                          post.isUserPost
                            ? handleDeleteUserPost(post.id)
                            : handleRemoveImportedCard(post.id)
                        }
                      >
                        {post.isUserPost ? '删除动态' : '移除搭子卡'}
                      </button>
                    </div>
                  )}

                  {commentsOpen && (
                    <div className={s.commentBox}>
                      {comments.length > 0 && (
                        <ul className={s.commentList}>
                          {comments.map((cm) => (
                            <li key={cm.id} className={s.commentItem}>
                              <strong className={s.commentAuthor}>{cm.author}</strong>
                              <span className={s.commentText}>{cm.text}</span>
                              <span className={s.commentTime}>
                                {formatRelativeTime(cm.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className={s.quickCheerRow} aria-label="快捷加油短评">
                        {QUICK_CHEERS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className={s.cheerChip}
                            onClick={() => addComment(post.id, q)}
                          >
                            {q}
                          </button>
                        ))}
                      </div>

                      <form
                        className={s.commentForm}
                        onSubmit={(e) => {
                          e.preventDefault();
                          addComment(post.id, commentDraft);
                        }}
                      >
                        <input
                          type="text"
                          className={s.commentInput}
                          maxLength={80}
                          value={commentDraft}
                          placeholder={`给${post.author}留一句加油或 Beta 交流…`}
                          aria-label={`给${post.author}写短评`}
                          onChange={(e) => setCommentDraft(e.target.value)}
                        />
                        <button
                          type="submit"
                          className={s.commentSendBtn}
                          disabled={!commentDraft.trim()}
                        >
                          发送
                        </button>
                      </form>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </section>
      )}

      {/* ========== Tab 2 · 岩馆排行 ========== */}
      {tab === 'rank' && (
        <section className={s.list} aria-label="岩馆排行">
          {/* 我的本机真实岩馆汇总（点击可筛选同馆排行） */}
          <Card variant="raised" pad="md" className={s.gymSummaryCard}>
            <div className={s.cardHead}>
              <h2 className={s.cardTitle}>我的常去岩馆</h2>
              <span className={s.cardSub}>
                {selectedGymKey ? '已按该馆筛选 · 再点取消' : '点岩馆可筛选同馆榜'}
              </span>
            </div>

            {localGyms.length > 0 ? (
              <div className={s.gymChipList}>
                {localGyms.slice(0, 4).map((g) => {
                  const active = selectedGymKey === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      aria-pressed={active}
                      className={`${s.gymStatTile} ${active ? s.gymStatTileOn : ''}`}
                      onClick={() => {
                        haptic('light');
                        setSelectedGymKey((cur) => (cur === g.key ? null : g.key));
                      }}
                    >
                      <span className={s.gymNameRow}>
                        <span className={s.gymName}>{g.name}</span>
                        {g.cityName && <span className={s.gymCityTag}>{g.cityName}</span>}
                      </span>
                      <span className={s.gymDetail}>
                        {g.sessions} 场 · {g.sends} 完攀
                        {g.best !== null ? ` · V${g.best}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={s.gymEmpty}>
                <p className={s.gymEmptyText}>还没有本机岩馆记录，去记第一场就能上榜！</p>
                <Link to="/log" className={s.gymEmptyLink} onClick={() => haptic('light')}>
                  去记录 →
                </Link>
              </div>
            )}
          </Card>

          {/* 我 vs 榜首 成绩对比卡 + 追赶提示 */}
          <Card variant="raised" pad="md" className={s.compareCard}>
            <div className={s.cardHead}>
              <h2 className={s.cardTitle}>搭子成绩对比</h2>
              <span className={s.rankPosBadge}>
                {METRIC_LABELS[rankMetric]}第 #{myRankPos} 名
              </span>
            </div>

            <div className={s.metricSwitch} role="tablist" aria-label="切换排行维度">
              {(
                [
                  { value: 'sends', label: '按完攀数' },
                  { value: 'hardest', label: '按最高 V 级' },
                  { value: 'flashRate', label: '按 FLASH 率' },
                ] as const
              ).map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="tab"
                  aria-selected={rankMetric === m.value}
                  className={`${s.filterPill} ${rankMetric === m.value ? s.filterPillOn : ''}`}
                  onClick={() => {
                    haptic('light');
                    setRankMetric(m.value);
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <p className={s.catchUpBanner}>{catchUpHint}</p>

            {leader && meRow && (
              <div className={s.compareRows}>
                <div className={s.compareItem}>
                  <div className={s.compareLabelRow}>
                    <span className={s.compareMetric}>完攀数</span>
                    <span className={s.compareVals}>
                      我 <strong>{meRow.sends}</strong> / 榜首 {leader.sends}
                    </span>
                  </div>
                  <div className={s.compareTrack}>
                    <div
                      className={`${s.compareFill} ${s.fillBanana}`}
                      style={{
                        width: `${Math.max(8, Math.min(100, Math.round((meRow.sends / Math.max(1, leader.sends)) * 100)))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className={s.compareItem}>
                  <div className={s.compareLabelRow}>
                    <span className={s.compareMetric}>最高 V 级</span>
                    <span className={s.compareVals}>
                      我 <strong>{meRow.hardest !== null ? `V${meRow.hardest}` : '—'}</strong> / 榜首{' '}
                      {leader.hardest !== null ? `V${leader.hardest}` : '—'}
                    </span>
                  </div>
                  <div className={s.compareTrack}>
                    <div
                      className={`${s.compareFill} ${s.fillOrange}`}
                      style={{
                        width: `${Math.max(
                          8,
                          Math.min(
                            100,
                            Math.round(
                              (((meRow.hardest ?? 0) + 1) / Math.max(1, (leader.hardest ?? 1) + 1)) *
                                100,
                            ),
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className={s.compareItem}>
                  <div className={s.compareLabelRow}>
                    <span className={s.compareMetric}>FLASH 率</span>
                    <span className={s.compareVals}>
                      我 <strong>{meRow.flashRate}%</strong> / 榜首 {leader.flashRate}%
                    </span>
                  </div>
                  <div className={s.compareTrack}>
                    <div
                      className={`${s.compareFill} ${s.fillMint}`}
                      style={{
                        width: `${Math.max(
                          8,
                          Math.min(
                            100,
                            Math.round(
                              (meRow.flashRate / Math.max(1, Math.max(leader.flashRate, meRow.flashRate))) *
                                100,
                            ),
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* 完整搭子排行榜 */}
          <Card variant="raised" pad="none" className={s.boardCard}>
            {leaderboard.map((entry, idx) => {
              const barPct = metricBarPct(entry);
              return (
                <div
                  key={entry.id}
                  className={`${s.boardRow} ${entry.isMe ? s.boardRowMe : ''}`}
                >
                  <span
                    className={`${s.medal} ${
                      idx === 0 ? s.medal1 : idx === 1 ? s.medal2 : idx === 2 ? s.medal3 : ''
                    }`}
                  >
                    {idx + 1}
                  </span>

                  <span className={s.boardAvatar} aria-hidden="true">
                    <MascotAvatar kind={entry.mascot} size={36} />
                  </span>

                  <div className={s.boardMain}>
                    <div className={s.boardTop}>
                      <span className={s.boardName}>{entry.name}</span>
                      {entry.isMe && <span className={s.myBadge}>MY</span>}
                      {entry.isImportedBuddy && <span className={s.realBadge}>真实搭子</span>}
                      {entry.isDemo && <span className={s.demoBadge}>示例</span>}
                      <span className={s.boardGym}>{entry.homeGym}</span>
                    </div>

                    <div className={s.boardBarWrap}>
                      <div className={s.boardTrack}>
                        <div
                          className={`${s.boardFill} ${entry.isMe ? s.boardFillMe : ''}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <span className={s.boardSends}>{metricValueLabel(entry)}</span>
                    </div>

                    <div className={s.boardMetrics}>
                      <span>{entry.sends} 完攀</span>
                      <span aria-hidden="true">·</span>
                      <span>最高 {entry.hardest !== null ? `V${entry.hardest}` : '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span>FLASH {entry.flashRate}%</span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.rankTitle}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </Card>

          {leaderboard.length <= 1 && (
            <Card variant="raised" pad="md" className={s.emptyCard}>
              <p className={s.emptyTitle}>想和真实爬友同台比拼？</p>
              <p className={s.emptySub}>
                让搭子在任意场次详情点「分享链接」，你粘贴导入就能自动加入本排行榜。
              </p>
              <div className={s.emptyActions}>
                <button
                  type="button"
                  className={s.emptyBtnPrimary}
                  onClick={() => {
                    haptic('light');
                    setImportOpen(true);
                  }}
                >
                  导入搭子战绩卡
                </button>
                {selectedGymKey && (
                  <button
                    type="button"
                    className={s.emptyBtnGhost}
                    onClick={() => setSelectedGymKey(null)}
                  >
                    取消岩馆筛选
                  </button>
                )}
              </div>
            </Card>
          )}
        </section>
      )}

      {/* ========== Tab 3 · 约攀广场 ========== */}
      {tab === 'meetup' && (
        <section className={s.list} aria-label="约攀广场">
          <div className={s.filterRow} role="tablist" aria-label="约攀局筛选">
            {(
              [
                { value: 'all', label: '全部局' },
                { value: 'joined', label: '我已报名' },
                { value: 'myGyms', label: '常去岩馆' },
                { value: 'beginner', label: '萌新友好' },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={meetupFilter === f.value}
                className={`${s.filterPill} ${meetupFilter === f.value ? s.filterPillOn : ''}`}
                onClick={() => {
                  haptic('light');
                  setMeetupFilter(f.value);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleMeetups.length === 0 ? (
            <Card variant="raised" pad="md" className={s.emptyCard}>
              <p className={s.emptyTitle}>这个筛选下还没有约攀局</p>
              <p className={s.emptySub}>
                自己发起一场，支持直接选全国 74 家知名岩馆并一键生成微信约攀口令！
              </p>
              <div className={s.emptyActions}>
                <button
                  type="button"
                  className={s.emptyBtnPrimary}
                  onClick={() => {
                    haptic('light');
                    setCreateMeetupOpen(true);
                  }}
                >
                  + 发起约攀局
                </button>
                <button
                  type="button"
                  className={s.emptyBtnGhost}
                  onClick={() => setMeetupFilter('all')}
                >
                  查看全部
                </button>
              </div>
            </Card>
          ) : (
            visibleMeetups.map((item) => {
              const joined = item.isUserCreated || Boolean(commState.joinedIds[item.id]);
              const count = item.isUserCreated
                ? item.joinedBase
                : item.joinedBase + (joined ? 1 : 0);
              const left = Math.max(0, item.capacity - count);
              const isFull = left === 0;
              const fillPct = Math.min(100, Math.round((count / Math.max(1, item.capacity)) * 100));

              return (
                <Card
                  key={item.id}
                  variant="raised"
                  pad="md"
                  className={`${s.meetupCard} ${s[`meetup_${item.accent}`]}`}
                >
                  <div className={s.meetupTop}>
                    <div className={s.meetupBadges}>
                      <span className={s.meetupDate}>{item.dateLabel}</span>
                      {item.isUserCreated && <span className={s.myBadge}>我发起的</span>}
                      {item.isDemo && <span className={s.demoBadge}>示例</span>}
                    </div>
                    <span className={s.meetupGrade}>{item.gradeRange}</span>
                  </div>

                  <h3 className={s.meetupTitle}>{item.title}</h3>

                  <div className={s.meetupInfo}>
                    <span className={s.meetupGym}>{item.gym}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.vibe}</span>
                  </div>

                  <div className={s.spotsBarWrap}>
                    <div className={s.spotsTrack}>
                      <div className={s.spotsFill} style={{ width: `${fillPct}%` }} />
                    </div>
                    <span className={s.spotsRemain}>
                      {isFull ? '已满员' : `还剩 ${left} 位`}
                    </span>
                  </div>

                  <div className={s.meetupFooter}>
                    <div className={s.hostRow}>
                      <span className={s.hostAvatar} aria-hidden="true">
                        <MascotAvatar kind={item.hostMascot} size={30} />
                      </span>
                      <div className={s.hostCopy}>
                        <span className={s.hostName}>发起人 · {item.host}</span>
                        <span className={s.spotsText}>
                          已报 {count}/{item.capacity} 人
                        </span>
                      </div>
                    </div>

                    <div className={s.meetupActions}>
                      <button
                        type="button"
                        className={s.copyInviteBtn}
                        onClick={() => void copyMeetupInvite(item, count)}
                      >
                        复制口令
                      </button>

                      {item.isUserCreated ? (
                        <button
                          type="button"
                          className={s.cancelMeetupBtn}
                          onClick={() => handleDeleteUserMeetup(item.id)}
                        >
                          取消局
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`${s.joinBtn} ${joined ? s.joinBtnOn : ''} ${
                            !joined && isFull ? s.joinBtnFull : ''
                          }`}
                          aria-pressed={joined}
                          onClick={() => toggleJoin(item)}
                        >
                          {joined ? '已报名 ✓' : isFull ? '已满员' : '我要上车'}
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </section>
      )}

      {/* ---------- 三个 iOS 原生抽屉 ---------- */}
      <PublishPostSheet
        open={publishOpen}
        sessions={sessions}
        defaultGym={defaultGym}
        onClose={() => setPublishOpen(false)}
        onPublish={handlePublishPost}
      />

      <ImportBuddySheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportBuddy}
      />

      <CreateMeetupSheet
        open={createMeetupOpen}
        defaultGym={defaultGym}
        recentGyms={localGyms.map((g) => g.name)}
        onClose={() => setCreateMeetupOpen(false)}
        onCreate={handleCreateMeetup}
      />

      {inspectShared && (
        <Suspense fallback={null}>
          <SharedSessionSheet
            session={inspectShared}
            onClose={() => setInspectShared(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
