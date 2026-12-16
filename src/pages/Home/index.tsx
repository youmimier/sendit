import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, splitYM, toDateStr, weekdayCn } from '@/lib/date';
import { monthStats, totals } from '@/lib/stats';
import { computeBananaRank } from '@/lib/bananaRank';
import { deriveProjects } from '@/lib/projects';
import { gradeLabel } from '@/lib/grades';
import {
  describeBackupStatus,
  downloadBackup,
  readBackupMeta,
  shouldRemindBackup,
  writeBackupMeta,
} from '@/lib/backup';
import type { Grade, Session } from '@/types';
import {
  LITE_SPORTS,
  computeMultiSportLiteSummary,
  formatHoursShort,
  getLiteSport,
  pickLatestUnifiedWorkout,
  useLiteMultiSportActivities,
  type LiteSportId,
} from '@/sports/summaryLite';
import {
  formatReminderLead,
  pickNextUpcomingPlan,
  useLiteWorkoutPlans,
} from '@/sports/scheduleLite';
import {
  BabyBanana,
  BananaClimbLogo,
  BuddyBananas,
  Button,
  Card,
  ConfirmDialog,
  SportMascot,
  StickyGlassBar,
  haptic,
  useToast,
} from '@/ui';
import s from './Home.module.css';

const BackupResultSheet = lazy(() => import('@/pages/Settings/BackupResultSheet'));

const WEEKLY_GOAL_KEY = 'sendit.weekly-goal.v1';
const PWA_TIP_KEY = 'sendit.pwa-tip-dismissed.v1';
const GOAL_STEPS = [2, 3, 4, 5, 7] as const;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone) || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

function readPwaTipDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(PWA_TIP_KEY) === '1';
  } catch {
    return false;
  }
}

function readWeeklyGoal(): number {
  if (typeof window === 'undefined') return 3;
  try {
    const n = Number(window.localStorage.getItem(WEEKLY_GOAL_KEY));
    return GOAL_STEPS.includes(n as (typeof GOAL_STEPS)[number]) ? n : 3;
  } catch {
    return 3;
  }
}

function computeMultiAthleteBadge(totalCount: number, activeSports: number): { level: number; title: string; accent: string } {
  if (totalCount >= 40 && activeSports >= 3) return { level: 5, title: '全能传奇', accent: '#B87400' };
  if (totalCount >= 20 || activeSports >= 4) return { level: 4, title: '硬核主力', accent: '#FF621F' };
  if (totalCount >= 10 || activeSports >= 3) return { level: 3, title: '高阶达人', accent: '#007AFF' };
  if (totalCount >= 3 || activeSports >= 2) return { level: 2, title: '进阶玩家', accent: '#14A85D' };
  return { level: 1, title: '热身新人', accent: '#D99A00' };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function shortDateCn(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日 · ${weekdayCn(dateStr)}`;
}

function formatActiveElapsed(minutes: number, startedDate: string): string {
  if (minutes >= 12 * 60) {
    return `开始于 ${shortDateCn(startedDate)}`;
  }
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const rem = minutes % 60;
    return rem > 0 ? `已攀爬 ${h} 小时 ${rem} 分钟` : `已攀爬 ${h} 小时`;
  }
  return `已攀爬 ${minutes} 分钟`;
}

function sessionBestSend(session: Session): { grade: Grade | null; isSend: boolean } {
  let bestSend: Grade | null = null;
  let bestAny: Grade | null = null;
  for (const c of session.climbs) {
    if (bestAny === null || c.grade > bestAny) bestAny = c.grade;
    if (c.result !== 'project' && (bestSend === null || c.grade > bestSend)) {
      bestSend = c.grade;
    }
  }
  if (bestSend !== null) return { grade: bestSend, isSend: true };
  return { grade: bestAny, isSend: false };
}

function sendRateEncourage(pct: number): string {
  if (pct >= 80) return '表现出色';
  if (pct >= 60) return '稳定发挥';
  if (pct >= 40) return '稳步推进';
  return '持续积累';
}

function timeGreeting(nowMs: number): string {
  const h = new Date(nowMs).getHours();
  if (h >= 5 && h < 11) return '早安，唤醒身体';
  if (h >= 11 && h < 14) return '午间充能时刻';
  if (h >= 14 && h < 18) return '午后状态在线';
  if (h >= 18 && h < 23) return '今晚，痛快流汗';
  return '深夜夜练时间';
}

const ChevronRight = (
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

const VideoIcon = (
  <svg viewBox="0 0 18 18" width="13" height="13" fill="none" aria-hidden="true">
    <rect x="2" y="4.5" width="9.5" height="9" rx="2" stroke="currentColor" strokeWidth="1.7" />
    <path
      d="m11.5 7.5 4.2-2v7l-4.2-2"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** 香蕉攀岩 (BANANA CLIMB) 四段式首页：品牌顶栏 · 攀岩主角任务卡 · 2×2 活力数据拼贴 · 最近一次冒险与搭子社区 */
export default function HomePage() {
  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const videos = useStore((st) => st.videos);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const endSession = useStore((st) => st.endSession);
  const loadDemo = useStore((st) => st.loadDemo);
  const exportJSON = useStore((st) => st.exportJSON);
  const navigate = useNavigate();
  const toast = useToast();

  const [demoAsk, setDemoAsk] = useState(false);
  const [backupMeta, setBackupMeta] = useState(() => readBackupMeta());
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [heroSport, setHeroSport] = useState<LiteSportId>('climbing');
  const heroTouchRef = useRef<{ x: number; y: number } | null>(null);

  const stepHeroSport = (delta: 1 | -1) => {
    haptic('tick');
    setHeroSport((cur) => {
      const idx = LITE_SPORTS.findIndex((sp) => sp.id === cur);
      const nextIdx = (idx + delta + LITE_SPORTS.length) % LITE_SPORTS.length;
      return LITE_SPORTS[nextIdx].id;
    });
  };

  const onHeroTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (t) heroTouchRef.current = { x: t.clientX, y: t.clientY };
  };

  const onHeroTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = heroTouchRef.current;
    heroTouchRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // 严格区分水平轻滑与页面竖向滚动，避免误触
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      stepHeroSport(dx < 0 ? 1 : -1);
    }
  };
  const [bentoView, setBentoView] = useState<'all' | 'climbing'>('all');
  const [weeklyGoal, setWeeklyGoal] = useState<number>(() => readWeeklyGoal());
  const [pwaDismissed, setPwaDismissed] = useState<boolean>(() => isStandaloneApp() || readPwaTipDismissed());
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const dismissPwaTip = () => {
    haptic('light');
    setPwaDismissed(true);
    try {
      window.localStorage.setItem(PWA_TIP_KEY, '1');
    } catch {
      // ignore
    }
  };

  const triggerPwaInstall = async () => {
    haptic('medium');
    if (installEvt) {
      await installEvt.prompt();
      const res = await installEvt.userChoice;
      setInstallEvt(null);
      if (res.outcome === 'accepted') {
        dismissPwaTip();
        toast('已添加到主屏幕', { tone: 'flash' });
      }
      return;
    }
    toast('点浏览器「分享」图标 →「添加到主屏幕」，即可全屏使用', { tone: 'paper', duration: 4800 });
  };

  const cycleWeeklyGoal = () => {
    haptic('tick');
    setWeeklyGoal((prev) => {
      const idx = GOAL_STEPS.indexOf(prev as (typeof GOAL_STEPS)[number]);
      const next = GOAL_STEPS[(idx + 1) % GOAL_STEPS.length];
      try {
        window.localStorage.setItem(WEEKLY_GOAL_KEY, String(next));
      } catch {
        /* ignore */
      }
      toast(`本周运动目标已设为 ${next} 场/周`, { tone: 'paper' });
      return next;
    });
  };

  const extraActivities = useLiteMultiSportActivities();
  const workoutPlans = useLiteWorkoutPlans();
  const nextPlan = useMemo(
    () => pickNextUpcomingPlan(workoutPlans, nowMs),
    [workoutPlans, nowMs],
  );
  // 距离下一场计划开始在 [-15min, +30min] 窗口内时，顶部浮出临近开练提醒条
  const imminentPlan = useMemo(() => {
    if (!nextPlan) return null;
    const diffMin = Math.round((nextPlan.startMs - nowMs) / 60_000);
    if (diffMin >= -15 && diffMin <= 30) {
      return { occ: nextPlan, diffMin };
    }
    return null;
  }, [nextPlan, nowMs]);
  const multiSummary = useMemo(
    () => computeMultiSportLiteSummary(sessions, extraActivities, nowMs),
    [sessions, extraActivities, nowMs],
  );
  const heroMeta = getLiteSport(heroSport);
  const hasMultiSport = multiSummary.extraCount > 0;
  const showUnifiedBento = hasMultiSport && bentoView === 'all';

  const active = sessions.find((x) => x.id === activeId && !x.endedAt);

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [active]);

  const ym = currentYM();
  const monthNum = splitYM(ym).month;
  const mStat = useMemo(() => monthStats(sessions, ym), [sessions, ym]);
  const allStat = useMemo(() => totals(sessions), [sessions]);
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);
  const multiBadge = useMemo(
    () => computeMultiAthleteBadge(multiSummary.totalCount, multiSummary.activeSportCount),
    [multiSummary.totalCount, multiSummary.activeSportCount],
  );
  const displayRank =
    multiSummary.extraCount > 0 && multiBadge.level > rank.tier.level
      ? multiBadge
      : { level: rank.tier.level, title: rank.tier.title, accent: rank.tier.accent };
  const goalPct = Math.min(100, Math.round((multiSummary.recent7dCount / weeklyGoal) * 100));
  const goalReached = multiSummary.recent7dCount >= weeklyGoal;
  const activeProjects = useMemo(
    () => deriveProjects(sessions, routeSets, routes).active.slice(0, 3),
    [sessions, routeSets, routes],
  );

  const hasData = sessions.length > 0 || multiSummary.extraCount > 0;
  const latestSession = sessions[0] ?? null;
  const latestUnified = useMemo(
    () => pickLatestUnifiedWorkout(latestSession, multiSummary.latestExtra),
    [latestSession, multiSummary.latestExtra],
  );

  const latestVideoCount = useMemo(() => {
    if (!latestSession) return 0;
    return videos.filter((v) => v.sessionId === latestSession.id).length;
  }, [videos, latestSession]);

  // 优先展示本月；若本月尚未开张但有历史记录，平滑展示历史累计避免冷冰冰的 0
  const useMonthScope = mStat.climbs > 0;
  const scopeStat = useMonthScope ? mStat : allStat;
  const scopeSub = useMonthScope ? '本月累计' : '累计战绩';

  const ratePct = scopeStat.climbs > 0 ? Math.round(scopeStat.sendRate * 100) : 0;
  const hardestGrade = allStat.hardestSend ?? scopeStat.hardestSend;
  const hardestLabel = hardestGrade === null ? '—' : `V${hardestGrade}`;

  const totalClimbs = allStat.climbs;
  const isDemo = sessions.some((x) => x.id.startsWith('demo-'));
  const remindBackup = shouldRemindBackup({ climbs: totalClimbs, isDemo, now: Date.now() }, backupMeta);

  const activeMinutes = active
    ? Math.max(1, Math.floor((nowMs - active.startedAt) / 60_000))
    : 0;

  const onBackup = () => {
    const json = exportJSON();
    try {
      setBackupMeta(downloadBackup(json, `sendit-${toDateStr()}.json`, totalClimbs));
      setExportResult({ ok: true, json });
    } catch {
      setExportResult({ ok: false, json });
    }
  };

  const onSnooze = () => {
    haptic('light');
    setBackupMeta(writeBackupMeta({ dismissedAt: Date.now() }));
  };

  const defaultGym = useMemo(
    () => sessions.find((x) => x.gym?.trim())?.gym?.trim() || undefined,
    [sessions],
  );

  const onStart = () => {
    haptic('medium');
    if (heroSport === 'climbing') {
      if (!active) startSession(defaultGym ? { gym: defaultGym } : undefined);
      navigate('/log');
      return;
    }
    navigate(`/sports?focus=${heroSport}&record=1`);
  };

  const loadAllDemoData = async () => {
    loadDemo();
    try {
      const [{ useSportStore }, { useScheduleStore }] = await Promise.all([
        import('@/sports/store'),
        import('@/sports/schedule'),
      ]);
      useSportStore.getState().loadDemoMultiSport();
      useScheduleStore.getState().loadSamplePlans();
    } catch {
      // ignore lazy demo failure
    }
  };

  const onDemoTrigger = () => {
    if (!hasData) {
      haptic('success');
      void loadAllDemoData();
      toast('全 6 项运动与日程示例已载入', { tone: 'flash' });
      return;
    }
    setDemoAsk(true);
  };

  const onDemoConfirm = () => {
    setDemoAsk(false);
    haptic('success');
    void loadAllDemoData();
    toast('全 6 项运动与日程示例已载入', { tone: 'flash' });
  };

  const latestMeta = useMemo(() => {
    if (!latestSession) return null;
    const sends = latestSession.climbs.filter((c) => c.result !== 'project').length;
    const flashes = latestSession.climbs.filter((c) => c.result === 'flash').length;
    const best = sessionBestSend(latestSession);
    const isPb =
      best.isSend &&
      best.grade !== null &&
      allStat.hardestSend !== null &&
      best.grade === allStat.hardestSend;
    return { sends, flashes, best, isPb };
  }, [latestSession, allStat.hardestSend]);

  return (
    <div className={s.page}>
      <StickyGlassBar
        title="MiGo 香蕉派"
        leading={<SportMascot sport={heroSport} size={24} />}
        trailing={
          <button
            type="button"
            className={s.stickyCtaBtn}
            onClick={onStart}
          >
            {heroSport === 'climbing' && active ? '继续上墙' : `记${heroMeta.name}`}
          </button>
        }
      />

      {/* ========== 第一段 · MiGo 香蕉派品牌顶栏 + 6 大萌兽全览坞 ========== */}
      <header className={s.header}>
        <div className={s.topBar}>
          <BananaClimbLogo
            size="md"
            kicker="BANANA SPORT CLUB"
            icon={<SportMascot sport={heroSport} size={38} />}
          />
          <Link
            to="/stats"
            className={s.rankPill}
            onClick={() => haptic('light')}
            aria-label={`当前成长等级：${displayRank.title} Lv.${displayRank.level}，点击查看统计`}
          >
            <span
              className={s.rankDot}
              style={{ background: displayRank.accent }}
              aria-hidden="true"
            />
            <span className={s.rankTitle}>{displayRank.title}</span>
            <span className={s.rankLv}>Lv.{displayRank.level}</span>
          </Link>
        </div>

        <div className={s.greetingBlock}>
          <h1 className={s.greeting}>{timeGreeting(nowMs)}</h1>
          <p className={s.tagline}>
            {hasData
              ? `已开启 ${multiSummary.activeSportCount}/6 项运动 · 近 7 天 ${multiSummary.recent7dCount} 场 · ${multiSummary.totalCalories} kcal`
              : '攀岩 · 跑步 · 健身 · 骑行 · 徒步 · 游泳，记录每一次进阶。'}
          </p>
        </div>

        {/* 临近开练极简浮条（计划开始前 30 分钟内自动浮现） */}
        {imminentPlan && (
          <Link
            to={
              imminentPlan.occ.plan.sport === 'climbing'
                ? '/log'
                : `/sports?focus=${imminentPlan.occ.plan.sport}&record=1`
            }
            className={s.imminentBar}
            onClick={() => haptic('medium')}
          >
            <span className={s.imminentDot} aria-hidden="true" />
            <span className={s.imminentText}>
              {imminentPlan.diffMin > 0
                ? `${imminentPlan.diffMin} 分钟后 · ${getLiteSport(imminentPlan.occ.plan.sport).name}（${imminentPlan.occ.plan.time}）`
                : `已到运动时间 · ${getLiteSport(imminentPlan.occ.plan.sport).name}`}
            </span>
            <span className={s.imminentGo}>去开练 →</span>
          </Link>
        )}

        {/* 6 大运动萌兽 3×2 全览互动坞（无需横滑，一屏全见 6 只动物） */}
        <div className={s.sportDockGrid} role="tablist" aria-label="切换今日运动项目">
          {LITE_SPORTS.map((sp) => {
            const selected = heroSport === sp.id;
            const cnt = multiSummary.perSportCounts[sp.id];
            return (
              <button
                key={sp.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`${s.sportDockTile} ${selected ? s.sportDockTileOn : ''}`}
                style={
                  selected
                    ? ({
                        '--dock-soft': sp.softBg,
                        '--dock-accent': sp.accent,
                        '--dock-glow': sp.heroGlow,
                      } as CSSProperties)
                    : undefined
                }
                onClick={() => {
                  haptic('tick');
                  setHeroSport(sp.id);
                }}
              >
                <span className={s.dockMascotWrap} aria-hidden="true">
                  <SportMascot sport={sp.id} size={40} />
                </span>
                <span className={s.dockCopy}>
                  <span className={s.dockName}>{sp.name}</span>
                  <span className={s.dockMeta}>
                    {cnt > 0 ? `${cnt} 场` : sp.mascotShort}
                  </span>
                </span>
                {selected && (
                  <span
                    className={s.dockActiveDot}
                    style={{ background: sp.accent }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* ========== 第二段 · 随所选运动换肤的动态主题任务舞台 ========== */}
      <section aria-label="今日运动任务">
        <div
          className={s.missionCard}
          onTouchStart={onHeroTouchStart}
          onTouchEnd={onHeroTouchEnd}
          style={{
            background: heroMeta.heroGrad,
            boxShadow: `0 14px 32px ${heroMeta.heroGlow}, inset 0 1px 0 rgba(255, 255, 255, 0.72)`,
          }}
        >
          {/* 动态运动柔光背景环 */}
          <div className={s.auraBackdrop} aria-hidden="true">
            <span
              className={s.auraRingLg}
              style={{ borderColor: `${heroMeta.accent}33` }}
            />
            <span
              className={s.auraBlobAccent}
              style={{ background: heroMeta.accent }}
            />
            <span className={s.auraGlowWhite} />
          </div>

          <div className={s.missionStage}>
            <div className={s.missionCopy}>
              <div className={s.missionTopRow}>
                {heroSport === 'climbing' && active ? (
                  <>
                    <span className={`${s.missionPill} ${s.missionPillLive}`}>
                      <span className={s.liveDot} aria-hidden="true" />
                      <span>LIVE · 正在上墙</span>
                    </span>
                    <button
                      type="button"
                      className={s.missionSubPill}
                      onClick={() => {
                        haptic('success');
                        endSession(active.id);
                        toast('已结束本次攀岩记录', { tone: 'paper' });
                      }}
                    >
                      <span className={s.missionSubPillInner}>结束</span>
                    </button>
                  </>
                ) : (
                  <span className={s.missionPill}>
                    <span
                      className={s.missionSportDot}
                      style={{ background: heroMeta.accent }}
                      aria-hidden="true"
                    />
                    <span>今日 · {heroMeta.name}</span>
                  </span>
                )}
                {!(heroSport === 'climbing' && active) && (
                  <Link
                    to={heroSport === 'climbing' ? '/watch' : `/sports?focus=${heroSport}`}
                    className={s.missionSubPill}
                    onClick={() => haptic('light')}
                  >
                    <span className={s.missionSubPillInner}>
                      {heroSport === 'climbing' ? '表端 ›' : '档案 ›'}
                    </span>
                  </Link>
                )}
              </div>

              <h2 className={s.missionTitle}>
                {heroSport === 'climbing' && active
                  ? (active.gym || '正在上墙')
                  : heroMeta.missionTitle}
              </h2>
              <p className={s.missionSub}>
                {heroSport === 'climbing'
                  ? active
                    ? `${formatActiveElapsed(activeMinutes, active.date)} · 本场 ${active.climbs.length} 条线`
                    : defaultGym
                      ? `默认带入「${defaultGym}」· 进场可随时切换`
                      : heroMeta.missionSub
                  : heroMeta.missionSub}
              </p>
            </div>

            <div key={heroSport} className={`${s.mascotStage} ${s.mascotSwap}`} aria-hidden="true">
              <SportMascot sport={heroSport} size={126} floating className={s.climberMascot} />
            </div>
          </div>

          {/* 当前运动实时状态条 */}
          <div className={s.heroMiniStrip}>
            <div className={s.heroMiniCell}>
              <strong>{multiSummary.perSportCounts[heroSport]}</strong>
              <span>{heroMeta.name}场次</span>
            </div>
            <span className={s.heroMiniDivider} aria-hidden="true" />
            <div className={s.heroMiniCell}>
              <strong>{multiSummary.recent7dCount}</strong>
              <span>近 7 天活跃</span>
            </div>
            <span className={s.heroMiniDivider} aria-hidden="true" />
            <div className={s.heroMiniCell}>
              <strong>{formatHoursShort(multiSummary.totalDurationSec)}</strong>
              <span>累计时长</span>
            </div>
          </div>

          <button
            type="button"
            className={s.missionCta}
            onClick={onStart}
          >
            <span className={s.ctaBadge} aria-hidden="true">{heroMeta.enBadge}</span>
            <span className={s.ctaText}>
              {heroSport === 'climbing' && active ? '继续上墙 →' : heroMeta.ctaLabel}
            </span>
          </button>

          <div className={s.heroSwipeDots} aria-hidden="true">
            {LITE_SPORTS.map((sp) => (
              <span
                key={sp.id}
                className={`${s.heroSwipeDot} ${sp.id === heroSport ? s.heroSwipeDotOn : ''}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ========== 近 7 天运动节拍与周目标进度卡 ========== */}
      <section aria-label="近 7 天运动节拍">
        <div className={s.rhythmCard}>
          <div className={s.rhythmHead}>
            <div className={s.rhythmTitleWrap}>
              <span className={s.rhythmKicker}>WEEKLY RHYTHM</span>
              <div className={s.rhythmTitleLine}>
                <strong className={s.rhythmTitle}>近 7 天运动节拍</strong>
                {multiSummary.streakDays >= 2 && (
                  <span className={s.streakBadge} aria-label={`已连续运动 ${multiSummary.streakDays} 天`}>
                    <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true">
                      <path d="M8.8 1.5c.3 2.1-1.2 3.1-1.9 4.2-.6.9-.6 2 .1 2.7.5.5 1.3.5 1.8 0 .4-.4.5-1 .4-1.6 1.7 1.1 2.8 2.8 2.8 4.6 0 2.3-1.8 4.1-4.1 4.1S3.8 13.7 3.8 11.4c0-2.5 1.7-4.5 2.9-6.2.8-1.1 1.6-2.3 2.1-3.7Z" />
                    </svg>
                    <span>连练 {multiSummary.streakDays} 天</span>
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              className={`${s.rhythmGoalBtn} ${goalReached ? s.rhythmGoalDone : ''}`}
              onClick={cycleWeeklyGoal}
              aria-label={`本周目标 ${multiSummary.recent7dCount}/${weeklyGoal} 场，点击调整每周目标`}
            >
              <span className={s.rhythmGoalPill}>
                {goalReached
                  ? `周目标 ${multiSummary.recent7dCount}/${weeklyGoal} ✓`
                  : `周目标 ${multiSummary.recent7dCount}/${weeklyGoal} 场`}
              </span>
            </button>
          </div>
          <Link to="/sports" className={s.rhythmDays} onClick={() => haptic('light')}>
            {multiSummary.weeklyDays.map((day) => {
              const activeDay = day.count > 0;
              return (
                <div
                  key={day.date}
                  className={`${s.rhythmDay} ${day.isToday ? s.rhythmDayToday : ''} ${activeDay ? s.rhythmDayActive : ''}`}
                >
                  <span className={s.rhythmLabel}>{day.label}</span>
                  <span className={s.rhythmDots}>
                    {activeDay ? (
                      day.sports.slice(0, 3).map((spId) => (
                        <span
                          key={spId}
                          className={s.rhythmDot}
                          style={{ background: getLiteSport(spId).accent }}
                        />
                      ))
                    ) : (
                      <span className={s.rhythmDotEmpty} />
                    )}
                  </span>
                </div>
              );
            })}
          </Link>
          <div className={s.rhythmProgressRow}>
            <div className={s.rhythmTrack} role="progressbar" aria-valuenow={goalPct} aria-valuemin={0} aria-valuemax={100} aria-label="本周运动目标完成度">
              <div className={s.rhythmFill} data-done={goalReached ? 'true' : 'false'} style={{ width: `${goalPct}%` }} />
            </div>
            <span className={s.rhythmProgressHint}>
              {goalReached
                ? '本周目标已达成'
                : `再练 ${Math.max(1, weeklyGoal - multiSummary.recent7dCount)} 场达成周目标 · 点右上角可改`}
            </span>
          </div>
        </div>
      </section>

      {/* ========== 运动日程表与手表提醒快捷卡 ========== */}
      <section aria-label="运动日程与手表提醒">
        <Link to="/schedule" className={s.scheduleBanner} onClick={() => haptic('light')}>
          <span
            className={s.scheduleIconWrap}
            style={
              nextPlan
                ? { background: getLiteSport(nextPlan.plan.sport).softBg }
                : undefined
            }
            aria-hidden="true"
          >
            {nextPlan ? (
              <SportMascot sport={nextPlan.plan.sport} size={38} />
            ) : (
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" stroke="currentColor" strokeWidth="1.9" />
                <path d="M8 3.2v3.6M16 3.2v3.6M3.5 9.8h17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                <circle cx="12" cy="14.6" r="1.6" fill="currentColor" />
              </svg>
            )}
          </span>
          <div className={s.scheduleCopy}>
            <span className={s.scheduleKicker}>SCHEDULE · WATCH REMINDER</span>
            {nextPlan ? (
              <>
                <strong className={s.scheduleTitle}>
                  下一场：{getLiteSport(nextPlan.plan.sport).name} ·{' '}
                  {nextPlan.isToday
                    ? '今天'
                    : nextPlan.isTomorrow
                      ? '明天'
                      : `${nextPlan.date.slice(5)}`}
                  {' '}
                  {nextPlan.plan.time}
                </strong>
                <span className={s.scheduleSub}>
                  {nextPlan.plan.watchReminder
                    ? `手表${formatReminderLead(nextPlan.plan.remindLeadMin)}`
                    : '未开启手表提醒'}
                  {nextPlan.plan.location ? ` · ${nextPlan.plan.location}` : ''}
                </span>
              </>
            ) : (
              <>
                <strong className={s.scheduleTitle}>运动日程表与手表提醒</strong>
                <span className={s.scheduleSub}>
                  排好下次运动日期与时间 · 同步手表准点震动提醒
                </span>
              </>
            )}
          </div>
          <span className={s.scheduleGo}>
            <span>{nextPlan ? '日程' : '去安排'}</span>
            {ChevronRight}
          </span>
        </Link>
      </section>

      {/* ========== V6 项目线 · 正在磨的线（最多 3 条，无标星时不占位） ========== */}
      {activeProjects.length > 0 && (
        <section className={s.section} aria-label="正在磨的项目线">
          <div className={s.secHead}>
            <div className={s.secLeft}>
              <h2 className={s.secTitle}>★ 正在磨的线</h2>
              <span className={s.monthPill}>{activeProjects.length} 条在磨</span>
            </div>
            <Link to="/log" className={s.secLink} onClick={() => haptic('light')}>
              <span>去磨线</span>
              {ChevronRight}
            </Link>
          </div>
          <div className={s.projList}>
            {activeProjects.map((p) => (
              <Link
                key={p.key}
                to="/log"
                className={s.projCard}
                onClick={() => haptic('light')}
              >
                <span className={s.projGrade}>{gradeLabel(p.grade)}</span>
                <span className={s.projBody}>
                  <span className={s.projTitle}>{p.title}</span>
                  <span className={s.projMeta}>
                    {p.gym} · 已磨 {p.sessionCount} 场 · {p.totalAttempts} 把
                  </span>
                </span>
                <span className={s.projArrow} aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ========== 第三段 · 活泼但有秩序的数据拼贴 (Bento Collage) ========== */}
      <section className={s.section} aria-label="我的运动战绩">
        <div className={s.secHead}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>{showUnifiedBento ? '综合运动战绩' : '我的攀岩战绩'}</h2>
            {hasMultiSport ? (
              <button
                type="button"
                className={s.scopeSwitchPill}
                onClick={() => {
                  haptic('light');
                  setBentoView((v) => (v === 'all' ? 'climbing' : 'all'));
                }}
              >
                {showUnifiedBento ? '全 6 项 · 切攀岩' : '攀岩 · 切全项'}
              </button>
            ) : (
              <span className={s.monthPill}>
                {useMonthScope || !hasData ? `本月 · ${monthNum}月` : '全部累计'}
              </span>
            )}
          </div>
          {hasData && (
            <Link
              to="/stats"
              className={s.secLink}
              onClick={() => haptic('light')}
            >
              <span>趋势</span>
              {ChevronRight}
            </Link>
          )}
        </div>

        {hasData ? (
          showUnifiedBento ? (
            <div className={s.bentoGrid}>
              <Link
                to="/sports"
                className={`${s.bentoTile} ${s.tileBanana}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>总运动次数</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{pad2(multiSummary.totalCount)}</span>
                  <span className={s.tileUnit}>次</span>
                </div>
                <span className={s.tileSub}>近 7 天活跃 {multiSummary.recent7dCount} 次</span>
              </Link>

              <Link
                to="/sports"
                className={`${s.bentoTile} ${s.tileMint}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>累计消耗</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{multiSummary.totalCalories}</span>
                  <span className={s.tileUnit}>kcal</span>
                </div>
                <span className={s.tileSub}>总时长 {formatHoursShort(multiSummary.totalDurationSec)}</span>
              </Link>

              <Link
                to="/sports"
                className={`${s.bentoTile} ${s.tileOrange}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>覆盖运动</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{multiSummary.activeSportCount}/6</span>
                  <span className={s.tileUnit}>项</span>
                </div>
                <span className={s.tileSub}>累计活跃 {multiSummary.activeDays} 天</span>
              </Link>

              <Link
                to="/stats"
                className={`${s.bentoTile} ${s.tileSky}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>攀岩最高</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{hardestLabel}</span>
                </div>
                <span className={s.tileSub}>完攀 {allStat.sends} 条</span>
              </Link>
            </div>
          ) : (
            <div className={s.bentoGrid}>
              {/* 1. 暖香蕉奶油底：完攀线路 */}
              <Link
                to="/stats"
                className={`${s.bentoTile} ${s.tileBanana}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>完攀线路</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{pad2(scopeStat.sends)}</span>
                  <span className={s.tileUnit}>条</span>
                </div>
                <span className={s.tileSub}>{scopeSub}</span>
              </Link>

              {/* 2. 清新薄荷绿底：完攀率 */}
              <Link
                to="/stats"
                className={`${s.bentoTile} ${s.tileMint}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>完攀率</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{ratePct}%</span>
                </div>
                <span className={s.tileSub}>{sendRateEncourage(ratePct)}</span>
              </Link>

              {/* 3. 阳光蜜橘橙底：最高难度 */}
              <Link
                to="/stats"
                className={`${s.bentoTile} ${s.tileOrange}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>最高难度</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{hardestLabel}</span>
                </div>
                <span className={s.tileSub}>个人最佳</span>
              </Link>

              {/* 4. 苹果天空蓝底：攀岩次数 */}
              <Link
                to="/history"
                className={`${s.bentoTile} ${s.tileSky}`}
                onClick={() => haptic('light')}
              >
                <span className={s.tileLabel}>攀岩次数</span>
                <div className={s.tileValRow}>
                  <span className={s.tileNum}>{pad2(scopeStat.sessions)}</span>
                  <span className={s.tileUnit}>次</span>
                </div>
                <span className={s.tileSub}>{scopeSub}</span>
              </Link>
            </div>
          )
        ) : (
          <Card variant="raised" pad="none" className={s.onboardingCard}>
            <div className={s.onboardingTop}>
              <div className={s.babyWrap} aria-hidden="true">
                <BabyBanana size={112} floating />
              </div>
              <div className={s.onboardingCopy}>
                <span className={s.onboardingTag}>GET STARTED</span>
                <h3 className={s.onboardingTitle}>开始记录你的运动</h3>
                <p className={s.onboardingText}>
                  任选一项运动开始，自动生成 7 天节拍与个人综合运动档案。
                </p>
              </div>
            </div>
            <div className={s.onboardingActions}>
              <Button variant="primary" size="md" full onClick={onStart}>
                开启第一场{heroMeta.name}
              </Button>
              <Button variant="secondary" size="md" full onClick={onDemoTrigger}>
                载入演示数据预览
              </Button>
            </div>
          </Card>
        )}
      </section>

      {/* ========== 备份提醒（保留完整 V5.1 保护能力） ========== */}
      {remindBackup && (
        <aside aria-label="备份提醒">
          <Card variant="raised" pad="md" className={s.backupCard}>
            <div className={s.backupHead}>
              <span className={s.backupIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path
                    d="M12 4v10m0 0 4-4m-4 4-4-4M5 17v2a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div className={s.backupBody}>
                <p className={s.backupTitle}>{totalClimbs} 条线路只存在这台手机里</p>
                <p className={s.backupStatus}>{describeBackupStatus(backupMeta, totalClimbs)}</p>
              </div>
            </div>
            <div className={s.backupActions}>
              <Button variant="primary" size="sm" onClick={onBackup}>
                立即备份
              </Button>
              <button type="button" className={s.textAction} onClick={onSnooze}>
                稍后提醒
              </button>
              <button
                type="button"
                className={s.textAction}
                onClick={() => navigate('/settings#backup')}
              >
                备份说明
              </button>
            </div>
          </Card>
        </aside>
      )}

      {/* ========== 第四段 · 最近一次运动动态 + 精简双列快捷卡 ========== */}
      <section className={s.section} aria-label="最近一次动态">
        <div className={s.secHead}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>最近一次动态</h2>
          </div>
          {hasData && (
            <Link
              to="/sports"
              className={s.secLink}
              onClick={() => haptic('light')}
            >
              <span>全部运动 →</span>
            </Link>
          )}
        </div>

        {latestUnified ? (
          latestUnified.sport === 'climbing' && latestSession && latestMeta ? (
            <Link
              to={`/session/${latestSession.id}`}
              className={s.adventureCard}
              onClick={() => haptic('light')}
            >
              <span className={s.adventureAvatar} style={{ background: '#FFF7CC' }} aria-hidden="true">
                <SportMascot sport="climbing" size={44} />
              </span>
              <div className={s.adventureMain}>
                <div className={s.adventureTop}>
                  <span className={s.sportMiniTag} style={{ background: '#FFF7CC', color: '#574A00' }}>
                    攀岩
                  </span>
                  <h3 className={s.adventureGym}>{latestSession.gym ?? '抱石馆'}</h3>
                  {latestVideoCount > 0 && (
                    <span className={s.videoChip} aria-label={`${latestVideoCount} 段视频`}>
                      {VideoIcon}
                      <span>{latestVideoCount}</span>
                    </span>
                  )}
                </div>
                <p className={s.adventureDate}>{shortDateCn(latestSession.date)}</p>
                <div className={s.adventureStats}>
                  <span>{latestSession.climbs.length} 条线路</span>
                  <span className={s.dot} aria-hidden="true">·</span>
                  <span className={s.adventureSend}>{latestMeta.sends} 完攀</span>
                  {latestMeta.flashes > 0 && (
                    <>
                      <span className={s.dot} aria-hidden="true">·</span>
                      <span className={s.adventureFlash}>{latestMeta.flashes} FLASH</span>
                    </>
                  )}
                </div>
              </div>

              <div className={s.adventureAside}>
                {latestMeta.best.grade !== null ? (
                  <span className={`${s.gradePill} ${latestMeta.isPb ? s.gradePillPb : ''}`}>
                    <strong className={s.gradePillNum}>V{latestMeta.best.grade}</strong>
                    <span className={s.gradePillTag}>
                      {latestMeta.isPb ? '个人最佳' : '本场最高'}
                    </span>
                  </span>
                ) : (
                  <span className={s.gradePill}>
                    <strong className={s.gradePillNum}>—</strong>
                    <span className={s.gradePillTag}>热身</span>
                  </span>
                )}
                <span className={s.adventureChev}>{ChevronRight}</span>
              </div>
            </Link>
          ) : (
            <Link
              to={latestUnified.to}
              className={s.adventureCard}
              onClick={() => haptic('light')}
            >
              <span
                className={s.adventureAvatar}
                style={{ background: getLiteSport(latestUnified.sport).softBg }}
                aria-hidden="true"
              >
                <SportMascot sport={latestUnified.sport} size={44} />
              </span>
              <div className={s.adventureMain}>
                <div className={s.adventureTop}>
                  <span
                    className={s.sportMiniTag}
                    style={{
                      background: getLiteSport(latestUnified.sport).softBg,
                      color: getLiteSport(latestUnified.sport).accent,
                    }}
                  >
                    {getLiteSport(latestUnified.sport).name}
                  </span>
                  <h3 className={s.adventureGym}>{latestUnified.title}</h3>
                </div>
                <p className={s.adventureDate}>{shortDateCn(latestUnified.date)}</p>
                <div className={s.adventureStats}>
                  <span>{latestUnified.subtitle}</span>
                </div>
              </div>

              <div className={s.adventureAside}>
                <span className={s.gradePill}>
                  <strong className={s.gradePillNum}>{latestUnified.badgeVal}</strong>
                  <span className={s.gradePillTag}>{latestUnified.badgeTag}</span>
                </span>
                <span className={s.adventureChev}>{ChevronRight}</span>
              </div>
            </Link>
          )
        ) : (
          <Link
            to="/log"
            className={s.adventureEmpty}
            onClick={() => haptic('light')}
          >
            <div className={s.adventureEmptyBody}>
              <span className={s.adventureEmptyTitle}>记录你的第一场运动</span>
              <span className={s.adventureEmptySub}>点底部「＋开练」，任意项目一步直达</span>
            </div>
            <span className={s.adventureChev}>{ChevronRight}</span>
          </Link>
        )}

        {/* 精简双列快捷卡：手表表端 + 岩猴搭子社区（去重原多运动大横幅） */}
        <div className={s.quickPair}>
          <Link
            to="/watch"
            className={`${s.quickPairCard} ${s.quickPairWatch}`}
            onClick={() => haptic('light')}
          >
            <span className={s.quickPairKicker}>WATCH MODE</span>
            <strong className={s.quickPairTitle}>智能手表模式</strong>
            <span className={s.quickPairSub}>表盘选线 · BLE 心率</span>
          </Link>

          <Link
            to="/community"
            className={s.quickPairCard}
            onClick={() => haptic('light')}
          >
            <span className={s.quickPairTop}>
              <span className={s.quickPairKickerLight}>COMMUNITY</span>
              <BuddyBananas size={34} />
            </span>
            <strong className={s.quickPairTitle}>MiGo 搭子社区</strong>
            <span className={s.quickPairSub}>晒战绩 · 岩馆榜 · 约局</span>
          </Link>
        </div>

        {/* 轻巧可关闭的「添加到手机主屏幕」原生全屏引导条 */}
        {!pwaDismissed && (
          <div className={s.pwaBar} role="region" aria-label="添加到主屏幕">
            <button
              type="button"
              className={s.pwaMainBtn}
              onClick={() => void triggerPwaInstall()}
            >
              <span className={s.pwaBadge}>APP</span>
              <span className={s.pwaCopy}>
                <strong>添加到手机主屏幕</strong>
                <span>无地址栏全屏体验 · 离线数据更稳</span>
              </span>
            </button>
            <button
              type="button"
              className={s.pwaClose}
              aria-label="关闭添加到主屏幕提示"
              onClick={dismissPwaTip}
            >
              ×
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据？"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话，先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={onDemoConfirm}
      />

      {exportResult !== null ? (
        <Suspense fallback={null}>
          <BackupResultSheet
            open={exportResult !== null}
            ok={exportResult.ok}
            json={exportResult.json}
            onClose={() => setExportResult(null)}
            onRetry={onBackup}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
