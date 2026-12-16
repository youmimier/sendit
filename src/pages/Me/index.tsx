import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { evaluate } from '@/lib/achievements';
import { totals } from '@/lib/stats';
import { computeBananaRank } from '@/lib/bananaRank';
import { describeBackupStatus, readBackupMeta } from '@/lib/backup';
import {
  describePersistStatus,
  getStoragePersistStatus,
  requestPersistentStorage,
  type PersistStatus,
} from '@/lib/persist';
import {
  LITE_SPORTS,
  computeMultiSportLiteSummary,
  useLiteMultiSportActivities,
  type LiteSportId,
} from '@/sports/summaryLite';
import { useThemeMode } from '@/lib/theme';
import { playUiSound, useSoundEnabled } from '@/lib/sound';
import {
  Card,
  SportMascot,
  StickyGlassBar,
  haptic,
  useToast,
} from '@/ui';
import s from './Me.module.css';

const WatchSyncSheet = lazy(() => import('@/features/watch/WatchSyncSheet'));

const AVATAR_KEY = 'sendit.profile-avatar.v1';
const SPORT_IDS: LiteSportId[] = LITE_SPORTS.map((x) => x.id);

function readSavedAvatar(): LiteSportId | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = window.localStorage.getItem(AVATAR_KEY) as LiteSportId | null;
    return v && SPORT_IDS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

function computeMultiLevelInfo(totalCount: number, activeSports: number) {
  if (totalCount >= 40 && activeSports >= 3) {
    return { level: 5, title: '全能传奇', enTitle: 'APEX LEGEND', tagline: '长期主义的见证，自成标杆', progress: 1, nextTitle: null, nextHint: '已登顶最高称号 · 继续刷新个人极限' };
  }
  if (totalCount >= 20 || activeSports >= 4) {
    return { level: 4, title: '硬核主力', enTitle: 'PRO CONTENDER', tagline: '强度与技巧兼备，掌控节奏', progress: Math.min(0.98, Math.max(0.12, totalCount / 40)), nextTitle: '全能传奇', nextHint: `距离「全能传奇」还差：再练 ${Math.max(0, 40 - totalCount)} 场${activeSports < 3 ? ` · 覆盖 ${3 - activeSports} 项新运动` : ''}` };
  }
  if (totalCount >= 10 || activeSports >= 3) {
    return { level: 3, title: '高阶达人', enTitle: 'PRIME ATHLETE', tagline: '多维突破，表现持续在线', progress: Math.min(0.98, Math.max(0.12, totalCount / 20)), nextTitle: '硬核主力', nextHint: `距离「硬核主力」还差：再练 ${Math.max(1, 20 - totalCount)} 场或覆盖 4 项运动` };
  }
  if (totalCount >= 3 || activeSports >= 2) {
    return { level: 2, title: '进阶玩家', enTitle: 'ACTIVE PLAYER', tagline: '状态起势，每周稳定输出', progress: Math.min(0.98, Math.max(0.15, totalCount / 10)), nextTitle: '高阶达人', nextHint: `距离「高阶达人」还差：再练 ${Math.max(1, 10 - totalCount)} 场或覆盖 3 项运动` };
  }
  return { level: 1, title: '热身新人', enTitle: 'MIGO ROOKIE', tagline: '迈出第一步，建立运动节奏', progress: Math.min(0.95, Math.max(0.05, totalCount / 3)), nextTitle: '进阶玩家', nextHint: `距离「进阶玩家」还差：再练 ${Math.max(1, 3 - totalCount)} 场或解锁第 2 项运动` };
}

const PERSIST_BADGE: Record<PersistStatus, string> = {
  granted: '已开启',
  denied: '去申请',
  unsupported: '不支持',
  unknown: '去检查',
};

const Chevron = (
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path
      d="M6 3.5L10.5 8L6 12.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ICONS = {
  badge: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M8 21h8m-4-4v4m-5-9a5 5 0 0 1-5-5V5h5m10 7a5 5 0 0 0 5-5V5h-5M7 4h10v7a5 5 0 0 1-10 0V4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  community: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <circle cx="9" cy="8.5" r="3" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.2" cy="9.8" r="2.4" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M3.8 19.2c.6-3.2 2.8-5 5.6-5s5 1.8 5.6 5M15.2 15c2.2.2 3.9 1.6 4.6 4.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  video: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="m16 10 5-2.5v9L16 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  insights: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M5 19V13M12 19V5M19 19V9"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 3 5 6v5.5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="m9.2 12.2 2 2 3.8-4.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  backup: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 4v10m0 0 3.8-3.8M12 14l-3.8-3.8M5 16.5v2A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

/** 我的：香蕉成长等级档案英雄卡 + 清晰分组功能入口 + 完整 V5.1 持久存储保护 */
export default function MePage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const toast = useToast();
  const navigate = useNavigate();
  const [watchOpen, setWatchOpen] = useState(false);
  const { resolved: resolvedTheme, toggleDark } = useThemeMode();
  const { enabled: soundEnabled, toggle: toggleSound } = useSoundEnabled();
  const [savedAvatar, setSavedAvatar] = useState<LiteSportId | null>(() => readSavedAvatar());

  const [persistStatus, setPersistStatus] = useState<PersistStatus | null>(null);

  useEffect(() => {
    let alive = true;
    void getStoragePersistStatus().then((st) => {
      if (alive) setPersistStatus(st);
    });
    return () => {
      alive = false;
    };
  }, []);

  const all = useMemo(() => totals(sessions), [sessions]);
  const extraActivities = useLiteMultiSportActivities();
  const multiSummary = useMemo(
    () => computeMultiSportLiteSummary(sessions, extraActivities),
    [sessions, extraActivities],
  );
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);
  const multiRank = useMemo(
    () => computeMultiLevelInfo(multiSummary.totalCount, multiSummary.activeSportCount),
    [multiSummary.totalCount, multiSummary.activeSportCount],
  );
  const useMultiTrack = multiSummary.extraCount > 0 && multiRank.level >= rank.tier.level;
  const displayProfile = useMultiTrack
    ? multiRank
    : {
        level: rank.tier.level,
        title: rank.tier.title,
        enTitle: rank.tier.enTitle,
        tagline: rank.tier.tagline,
        progress: rank.progress,
        nextTitle: rank.nextTier?.title ?? null,
        nextHint: rank.nextHint,
      };

  const dominantSport = useMemo<LiteSportId>(() => {
    let best: LiteSportId = 'climbing';
    let bestCnt = -1;
    for (const sp of LITE_SPORTS) {
      const cnt = multiSummary.perSportCounts[sp.id];
      if (cnt > bestCnt) {
        bestCnt = cnt;
        best = sp.id;
      }
    }
    return bestCnt > 0 ? best : 'climbing';
  }, [multiSummary.perSportCounts]);
  const avatarSport = savedAvatar ?? dominantSport;

  const cycleAvatar = () => {
    haptic('light');
    const idx = SPORT_IDS.indexOf(avatarSport);
    const next = SPORT_IDS[(idx + 1) % SPORT_IDS.length];
    setSavedAvatar(next);
    try {
      window.localStorage.setItem(AVATAR_KEY, next);
    } catch {
      /* ignore */
    }
    const meta = LITE_SPORTS.find((x) => x.id === next);
    toast(`已切换专属头像为「${meta?.name ?? next}」形象`, { tone: 'paper' });
  };

  const badges = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = badges.filter((b) => b.unlocked).length;
  const backupMeta = useMemo(() => readBackupMeta(), [sessions]);

  const hardestLabel = all.hardestSend === null ? '—' : `V${all.hardestSend}`;
  const progressPct = Math.round(displayProfile.progress * 100);
  const backupLine =
    all.climbs > 0
      ? describeBackupStatus(backupMeta, all.climbs)
      : multiSummary.totalCount > 0
        ? `仅本机保存 · 已有 ${multiSummary.totalCount} 场运动记录`
        : '仅本机保存 · 还没有记录';

  const persistDesc = persistStatus ? describePersistStatus(persistStatus) : null;
  const persistSubtitle = persistDesc
    ? persistDesc.suggestAddToHome
      ? `${persistDesc.label} · 建议添加到主屏幕并定期备份`
      : persistDesc.label
    : '正在检查浏览器持久存储状态…';

  const onPersistClick = async () => {
    haptic('light');
    if (persistStatus === 'granted' || persistStatus === 'unsupported') {
      const desc = describePersistStatus(persistStatus);
      toast(desc.hint, { tone: 'neutral', duration: 4600 });
      return;
    }
    const next = await requestPersistentStorage();
    setPersistStatus(next);
    const desc = describePersistStatus(next);
    toast(desc.hint, { tone: next === 'granted' ? 'flash' : 'neutral', duration: 4600 });
  };

  return (
    <div className={s.page}>
      <StickyGlassBar
        title="我的"
        leading={<SportMascot sport={avatarSport} size={24} />}
        trailing={
          <button
            type="button"
            className={s.themePillBtn}
            onClick={() => {
              haptic('light');
              toggleDark();
            }}
          >
            <span>{resolvedTheme === 'dark' ? '浅色' : '深色'}</span>
          </button>
        }
      />

      <header className={s.header}>
        <div className={s.headerTopRow}>
          <span className={s.kicker}>MIGO · PROFILE</span>
          <div className={s.headerQuickBtns}>
            <button
              type="button"
              className={`${s.soundQuickBtn} ${!soundEnabled ? s.soundQuickMuted : ''}`}
              onClick={() => {
                const next = !soundEnabled;
                toggleSound();
                if (next) playUiSound('medium', true);
                toast(next ? '已开启 Apple 风格点击音效' : '已切换为静音模式', { tone: 'paper' });
              }}
              aria-label={soundEnabled ? '关闭点击音效' : '开启点击音效'}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? (
                <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M3.5 8v4h3.2L11 15.2V4.8L6.7 8H3.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <path d="M14 7.5a3.5 3.5 0 0 1 0 5M16.2 5.4a6.4 6.4 0 0 1 0 9.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M3.5 8v4h3.2L11 15.2V4.8L6.7 8H3.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <path d="m14 8 3.5 4M17.5 8 14 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              )}
              <span>{soundEnabled ? '音效' : '静音'}</span>
            </button>
            <button
              type="button"
              className={s.themePillBtn}
              onClick={() => {
                haptic('light');
                toggleDark();
              }}
              aria-label={resolvedTheme === 'dark' ? '切换为浅色主题' : '切换为深色夜练主题'}
            >
              {resolvedTheme === 'dark' ? (
                <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M15.8 11.8A6.3 6.3 0 0 1 8.2 4.2a6.4 6.4 0 1 0 7.6 7.6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
              )}
              <span>{resolvedTheme === 'dark' ? '浅色' : '夜练'}</span>
            </button>
          </div>
        </div>
        <h1 className={s.title}>我的</h1>
        <p className={s.subtitle}>离线优先 · 支持多设备同步与 WebDAV 云备份</p>
      </header>

      {/* ---------- 顶部 Apple Athlete 简洁白底运动档案卡 ---------- */}
      <Card variant="raised" pad="none" className={s.profileCard} aria-label="运动成长等级档案">
        <div className={s.profileGlow} aria-hidden="true" />

        <div className={s.rankHero}>
          <button
            type="button"
            className={s.mascotBadge}
            onClick={cycleAvatar}
            aria-label="切换专属运动动物头像"
          >
            <SportMascot sport={avatarSport} size={74} floating />
            <span className={s.avatarHint}>换头像</span>
          </button>
          <div className={s.rankInfo}>
            <span className={s.rankLevelPill}>
              Lv.{displayProfile.level} · {displayProfile.enTitle}
            </span>
            <h2 className={s.rankTitle}>{displayProfile.title}</h2>
            <p className={s.rankTagline}>{displayProfile.tagline}</p>
            {multiSummary.activeSportCount > 0 ? (
              <div className={s.sportDotsRow} aria-label={`已激活 ${multiSummary.activeSportCount} 项运动`}>
                {LITE_SPORTS.filter((sp) => multiSummary.perSportCounts[sp.id] > 0).map((sp) => (
                  <span key={sp.id} className={s.activeSportChip}>
                    <span className={s.activeSportDot} style={{ background: sp.accent }} />
                    {sp.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* 下一级精简进度条 */}
        <div className={s.progressBlock}>
          <div className={s.progressTop}>
            <span className={s.progressLabel}>
              {displayProfile.nextTitle ? `晋级「${displayProfile.nextTitle}」` : '已达最高称号'}
            </span>
            <span className={s.progressPct}>{progressPct}%</span>
          </div>
          <div
            className={s.progressTrack}
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="成长等级进度"
          >
            <div className={s.progressFill} style={{ width: `${progressPct}%` }} />
          </div>
          <p className={s.progressHint}>{displayProfile.nextHint}</p>
        </div>

        <div className={s.statsGrid}>
          <div className={s.statCol}>
            <span className={s.statVal}>{multiSummary.totalCount}</span>
            <span className={s.statLbl}>{multiSummary.extraCount > 0 ? `总运动(${multiSummary.activeSportCount}项)` : '总次数'}</span>
          </div>
          <div className={s.statCol}>
            <span className={`${s.statVal} ${all.hardestSend !== null ? s.statValFlash : ''}`}>
              {hardestLabel}
            </span>
            <span className={s.statLbl}>最高完攀</span>
          </div>
          <div className={s.statCol}>
            <span className={s.statVal}>
              {unlocked}/{badges.length}
            </span>
            <span className={s.statLbl}>徽章</span>
          </div>
        </div>

        <Link to="/settings#backup" className={s.backupCapsule} onClick={() => haptic('light')}>
          <span
            className={backupMeta.lastExportAt ? s.dotOk : s.dotWarn}
            aria-hidden="true"
          />
          <span className={s.backupText}>{backupLine}</span>
          <span className={s.backupCta}>备份 ›</span>
        </Link>
      </Card>

      {/* ---------- 分组 1：工具、社区与成就（精简去重，高价值直达） ---------- */}
      <section className={s.group} aria-label="工具与成就">
        <h2 className={s.groupTitle}>工具与成就</h2>
        <Card variant="raised" pad="none" className={s.groupCard}>
          <button
            type="button"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => {
              haptic('light');
              setWatchOpen(true);
            }}
          >
            <span className={`${s.squircle} ${s.sqTeal}`} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <rect x="6" y="5" width="12" height="14" rx="3.5" stroke="currentColor" strokeWidth="2" />
                <path d="M9 5V2.8h6V5M9 19v2.2h6V19M9.5 12h1.6l1.1-2.5 1.4 4.5 1-2h1.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>智能手表联动与表端</span>
              <span className={s.rowSub}>表盘选线 · BLE 心率 · 多品牌导入</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.previewPill}>免手机记</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </button>

          <Link
            to="/schedule"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBanana}`} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <rect x="4" y="5.5" width="16" height="14.5" rx="3.2" stroke="currentColor" strokeWidth="2" />
                <path d="M8.5 3.5v3.5M15.5 3.5v3.5M4 10h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <circle cx="12" cy="14.8" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>运动日程与手表提醒</span>
              <span className={s.rowSub}>日期表规划 · .ics 同步手表准点震动</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.previewPill}>手表提醒</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/history"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBlue}`} aria-hidden="true">
              {ICONS.insights}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>攀岩日记与换线日历</span>
              <span className={s.rowSub}>全部场次搜索 · 岩馆换线排期</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowVal}>{all.sessions} 场</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/community"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqTeal}`} aria-hidden="true">
              {ICONS.community}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>MiGo 搭子社区</span>
              <span className={s.rowSub}>动态 · 岩馆榜 · 约攀 · 战绩互导</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.previewPill}>搭子直连</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/videos"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqCoral}`} aria-hidden="true">
              {ICONS.video}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>视频相册</span>
              <span className={s.rowSub}>仅存本机 · 按时间轴关联线路</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowVal}>{videos.length} 段</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to={`/year/${new Date().getFullYear()}`}
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBanana}`} aria-hidden="true">
              {ICONS.badge}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>{new Date().getFullYear()} 年度报告</span>
              <span className={s.rowSub}>破级时间线 · 主场 · 年度战报海报</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.previewPill}>WRAPPED</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/badges"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBanana}`} aria-hidden="true">
              {ICONS.badge}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>运动成就馆</span>
              <span className={s.rowSub}>徽章墙与成长里程碑</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowVal}>
                {unlocked}/{badges.length}
              </span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>
        </Card>
      </section>

      {/* ---------- 分组 2：数据与保护（完整保留 V5.1 持久存储保护） ---------- */}
      <section className={s.group} aria-label="数据与保护">
        <h2 className={s.groupTitle}>数据与保护</h2>
        <Card variant="raised" pad="none" className={s.groupCard}>
          <button
            type="button"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => void onPersistClick()}
          >
            <span className={`${s.squircle} ${s.sqGreen}`} aria-hidden="true">
              {ICONS.shield}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>本地存储保护</span>
              <span className={s.rowSub}>{persistSubtitle}</span>
            </span>
            <span className={s.rowRight}>
              <span
                className={`${s.rowVal} ${persistStatus === 'granted' ? s.rowValOk : ''}`}
              >
                {persistStatus ? PERSIST_BADGE[persistStatus] : '…'}
              </span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </button>

          <Link
            to="/settings#backup"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqIndigo}`} aria-hidden="true">
              {ICONS.backup}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>备份与恢复</span>
              <span className={s.rowSub}>导出 JSON · 安全合并导入</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/settings"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqSlate}`} aria-hidden="true">
              {ICONS.settings}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>设置</span>
              <span className={s.rowSub}>演示数据、清空与关于</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>
        </Card>
      </section>

      {watchOpen ? (
        <Suspense fallback={null}>
          <WatchSyncSheet
            open={watchOpen}
            onClose={() => setWatchOpen(false)}
            onSaved={(sid) => navigate(`/session/${sid}?ai=1`)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
