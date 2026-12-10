import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { totals } from '@/lib/stats';
import { computeBananaRank, type BananaMascotKind } from '@/lib/bananaRank';
import { groupGymNames, normalizeGymName } from '@/lib/gym';
import { weekdayCn } from '@/lib/date';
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
import s from './Community.module.css';

type CommunityTab = 'feed' | 'rank' | 'meetup';

interface FeedPost {
  id: string;
  author: string;
  isMe?: boolean;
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

interface RankEntry {
  id: string;
  name: string;
  isMe?: boolean;
  mascot: BananaMascotKind;
  rankTitle: string;
  homeGym: string;
  sends: number;
  hardest: Grade | null;
  flashRate: number; // 0..100
}

interface MeetupItem {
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
  accent: 'banana' | 'mint' | 'orange' | 'sky';
}

const DEMO_FEED: FeedPost[] = [
  {
    id: 'buddy-xiaojiao',
    author: '小猴',
    mascot: 'climber',
    rankTitle: '攀墙岩猴',
    gym: '岩时攀岩馆',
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
    mascot: 'warrior',
    rankTitle: '岩壁猴王',
    gym: '蜂巢抱石',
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
    mascot: 'baby',
    rankTitle: '灵巧猴手',
    gym: 'BLOC 41',
    timeLabel: '2 天前',
    bestGrade: 2,
    sends: 5,
    flashes: 3,
    caption: '新手第二周！一口气连刷 5 条绿标 V2，学会重心贴墙之后轻松太多了，快乐上墙！',
    tags: ['萌新进阶', '连刷 5 条', '平衡板'],
    baseLikes: 14,
  },
];

const DEMO_BUDDIES_RANK: RankEntry[] = [
  {
    id: 'rank-ayan',
    name: '阿岩',
    mascot: 'warrior',
    rankTitle: '岩壁猴王',
    homeGym: '蜂巢抱石',
    sends: 54,
    hardest: 6,
    flashRate: 41,
  },
  {
    id: 'rank-xiaojiao',
    name: '小蕉',
    mascot: 'climber',
    rankTitle: '攀墙岩猴',
    homeGym: '岩时攀岩馆',
    sends: 32,
    hardest: 4,
    flashRate: 34,
  },
  {
    id: 'rank-dajiao',
    name: '大蕉哥',
    mascot: 'climber',
    rankTitle: '攀墙岩猴',
    homeGym: '野猫岩舍',
    sends: 26,
    hardest: 5,
    flashRate: 28,
  },
  {
    id: 'rank-mango',
    name: '闪电芒',
    mascot: 'baby',
    rankTitle: '灵巧猴手',
    homeGym: 'BLOC 41',
    sends: 12,
    hardest: 2,
    flashRate: 45,
  },
];

const MEETUPS: MeetupItem[] = [
  {
    id: 'meetup-sat-yanshi',
    title: '周六午后快乐刷线局',
    dateLabel: '本周六 14:30',
    gym: '岩时攀岩馆',
    gradeRange: 'V2–V5',
    host: '小蕉',
    hostMascot: 'climber',
    vibe: '互相拍 Beta · 轻松氛围',
    joinedBase: 3,
    capacity: 6,
    accent: 'banana',
  },
  {
    id: 'meetup-fri-hive',
    title: '周五下班夜爬拆红点',
    dateLabel: '本周五 19:30',
    gym: '蜂巢抱石',
    gradeRange: 'V4–V7',
    host: '阿岩',
    hostMascot: 'warrior',
    vibe: '死磕难点 · 指力拉满',
    joinedBase: 4,
    capacity: 6,
    accent: 'orange',
  },
  {
    id: 'meetup-sun-bloc',
    title: '周日小岩猴萌新友好场',
    dateLabel: '本周日 10:30',
    gym: 'BLOC 41',
    gradeRange: 'V0–V3',
    host: '闪电芒',
    hostMascot: 'baby',
    vibe: '新手友好 · 免费互相拍视频',
    joinedBase: 2,
    capacity: 5,
    accent: 'mint',
  },
  {
    id: 'meetup-wed-cat',
    title: '周三晚平衡板摸鱼局',
    dateLabel: '下周三 20:00',
    gym: '野猫岩舍',
    gradeRange: 'V1–V4',
    host: '大蕉哥',
    hostMascot: 'climber',
    vibe: '平衡脚法 · 爬完喝冰饮',
    joinedBase: 3,
    capacity: 5,
    accent: 'sky',
  },
];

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

const PlayIcon = (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
    <path d="M8.5 6.8v10.4L17.5 12 8.5 6.8Z" fill="currentColor" />
  </svg>
);

export default function CommunityPage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState<CommunityTab>('feed');
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [popId, setPopId] = useState<string | null>(null);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});

  const allStat = useMemo(() => totals(sessions), [sessions]);
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);

  // 汇总本机真实岩馆数据（使用 normalizeGymName / groupGymNames）
  const localGyms = useMemo(() => {
    const rawNames = sessions.map((x) => x.gym ?? '').filter(Boolean);
    const groups = groupGymNames(rawNames);
    const displayMap = new Map(groups.map((g) => [g.key, g.display]));

    const map = new Map<
      string,
      { key: string; name: string; sessions: number; sends: number; best: Grade | null }
    >();

    for (const sess of sessions) {
      const raw = (sess.gym ?? '').trim() || '常去岩馆';
      const key = normalizeGymName(raw) || raw;
      const display = displayMap.get(key) ?? raw;
      const cur = map.get(key) ?? { key, name: display, sessions: 0, sends: 0, best: null };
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

  // 本机最近一场动态 + 3 位香蕉搭子动态
  const feedPosts = useMemo<FeedPost[]>(() => {
    const latest = sessions[0];
    if (!latest) return DEMO_FEED;

    const sends = latest.climbs.filter((c) => c.result !== 'project').length;
    const flashes = latest.climbs.filter((c) => c.result === 'flash').length;
    const best = sessionBest(latest);
    const latestVid = videos.find((v) => v.sessionId === latest.id);

    const myPost: FeedPost = {
      id: `me-${latest.id}`,
      author: '我',
      isMe: true,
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
    };

    return [myPost, ...DEMO_FEED];
  }, [sessions, videos, rank.tier]);

  // 真实本机数据 + 演示搭子成绩，排出岩馆/好友榜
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

    return [myEntry, ...DEMO_BUDDIES_RANK].sort(
      (a, b) =>
        b.sends - a.sends ||
        (b.hardest ?? -1) - (a.hardest ?? -1) ||
        b.flashRate - a.flashRate,
    );
  }, [allStat, rank.tier, localGyms]);

  const topSends = Math.max(1, ...leaderboard.map((e) => e.sends));
  const leader = leaderboard[0];
  const meRow = leaderboard.find((e) => e.isMe)!;
  const myRankPos = leaderboard.findIndex((e) => e.isMe) + 1;

  const toggleLike = (id: string) => {
    haptic('light');
    setLikedIds((prev) => {
      const nextOn = !prev[id];
      if (nextOn) {
        setPopId(id);
        window.setTimeout(() => setPopId((cur) => (cur === id ? null : cur)), 360);
      }
      return { ...prev, [id]: nextOn };
    });
  };

  const toggleJoin = (item: MeetupItem) => {
    const already = Boolean(joinedIds[item.id]);
    if (!already) {
      haptic('success');
      setJoinedIds((prev) => ({ ...prev, [item.id]: true }));
      toast(`已上车！${item.dateLabel} · ${item.gym}见`, { tone: 'flash' });
    } else {
      haptic('light');
      setJoinedIds((prev) => ({ ...prev, [item.id]: false }));
      toast(`已取消「${item.title}」报名`, { tone: 'neutral' });
    }
  };

  const onVideoTap = (post: FeedPost) => {
    haptic('light');
    if (post.isMe) {
      navigate('/videos');
      return;
    }
    toast('本地互动预览 · 你的真实视频可在「视频相册」管理', { tone: 'neutral' });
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
              navigate(-1);
            }}
          >
            {BackIcon}
            <span>返回</span>
          </button>
          <span className={s.previewBadge}>本地互动预览 · 云端同步开发中</span>
        </div>
        <h1 className={s.title}>攀岩搭子</h1>
      </header>

      {/* ---------- 顶部活泼香蕉搭子横幅卡 ---------- */}
      <Card variant="raised" pad="none" className={s.heroBanner}>
        <div className={s.heroCopy}>
          <span className={s.heroKicker}>CLIMBING BUDDIES</span>
          <h2 className={s.heroTitle}>找个搭子，一起上墙！</h2>
          <p className={s.heroSub}>
            本机战绩已同步至排行榜，给搭子点个赞或一键报名周末约攀局。
          </p>
        </div>
        <div className={s.heroArt} aria-hidden="true">
          <BuddyBananas size={120} floating />
        </div>
      </Card>

      {/* ---------- 3 个滑动胶囊 Tab ---------- */}
      <SegmentedControl<CommunityTab>
        label="攀岩搭子频道"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'feed', label: '搭子动态' },
          { value: 'rank', label: '岩馆排行' },
          { value: 'meetup', label: '约攀广场' },
        ]}
      />

      {/* ========== Tab 1 · 搭子动态 ========== */}
      {tab === 'feed' && (
        <section className={s.list} aria-label="搭子动态">
          {feedPosts.map((post) => {
            const liked = Boolean(likedIds[post.id]);
            const likeCount = post.baseLikes + (liked ? 1 : 0);
            const popping = popId === post.id;

            return (
              <Card
                key={post.id}
                variant="raised"
                pad="md"
                className={`${s.feedCard} ${post.isMe ? s.feedCardMe : ''}`}
              >
                <div className={s.feedHead}>
                  <span className={s.avatarWrap} aria-hidden="true">
                    <MascotAvatar kind={post.mascot} size={42} />
                  </span>
                  <div className={s.authorMeta}>
                    <div className={s.authorRow}>
                      <span className={s.authorName}>{post.author}</span>
                      {post.isMe && <span className={s.myBadge}>MY</span>}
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
              </Card>
            );
          })}
        </section>
      )}

      {/* ========== Tab 2 · 岩馆排行 ========== */}
      {tab === 'rank' && (
        <section className={s.list} aria-label="岩馆排行">
          {/* 我的本机真实岩馆汇总 */}
          <Card variant="raised" pad="md" className={s.gymSummaryCard}>
            <div className={s.cardHead}>
              <h2 className={s.cardTitle}>我的常去岩馆</h2>
              <span className={s.cardSub}>本机真实汇总</span>
            </div>

            {localGyms.length > 0 ? (
              <div className={s.gymChipList}>
                {localGyms.slice(0, 4).map((g) => (
                  <div key={g.key} className={s.gymStatTile}>
                    <span className={s.gymName}>{g.name}</span>
                    <span className={s.gymDetail}>
                      {g.sessions} 场 · {g.sends} 完攀
                      {g.best !== null ? ` · V${g.best}` : ''}
                    </span>
                  </div>
                ))}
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

          {/* 我 vs 榜首 成绩对比卡 */}
          <Card variant="raised" pad="md" className={s.compareCard}>
            <div className={s.cardHead}>
              <h2 className={s.cardTitle}>好友成绩对比</h2>
              <span className={s.rankPosBadge}>当前第 #{myRankPos} 名</span>
            </div>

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
                          Math.round((((meRow.hardest ?? 0) + 1) / Math.max(1, (leader.hardest ?? 1) + 1)) * 100),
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
                      width: `${Math.max(8, Math.min(100, Math.round((meRow.flashRate / Math.max(1, Math.max(leader.flashRate, meRow.flashRate))) * 100)))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* 完整搭子排行榜 */}
          <Card variant="raised" pad="none" className={s.boardCard}>
            {leaderboard.map((entry, idx) => {
              const barPct = Math.max(10, Math.round((entry.sends / topSends) * 100));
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
                      <span className={s.boardGym}>{entry.homeGym}</span>
                    </div>

                    <div className={s.boardBarWrap}>
                      <div className={s.boardTrack}>
                        <div
                          className={`${s.boardFill} ${entry.isMe ? s.boardFillMe : ''}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <span className={s.boardSends}>{entry.sends} 条</span>
                    </div>

                    <div className={s.boardMetrics}>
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
        </section>
      )}

      {/* ========== Tab 3 · 约攀广场 ========== */}
      {tab === 'meetup' && (
        <section className={s.list} aria-label="约攀广场">
          {MEETUPS.map((item) => {
            const joined = Boolean(joinedIds[item.id]);
            const count = item.joinedBase + (joined ? 1 : 0);

            return (
              <Card
                key={item.id}
                variant="raised"
                pad="md"
                className={`${s.meetupCard} ${s[`meetup_${item.accent}`]}`}
              >
                <div className={s.meetupTop}>
                  <span className={s.meetupDate}>{item.dateLabel}</span>
                  <span className={s.meetupGrade}>{item.gradeRange}</span>
                </div>

                <h3 className={s.meetupTitle}>{item.title}</h3>

                <div className={s.meetupInfo}>
                  <span className={s.meetupGym}>{item.gym}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.vibe}</span>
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

                  <button
                    type="button"
                    className={`${s.joinBtn} ${joined ? s.joinBtnOn : ''}`}
                    aria-pressed={joined}
                    onClick={() => toggleJoin(item)}
                  >
                    {joined ? '已报名 ✓' : '我要上车'}
                  </button>
                </div>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}
