import { useEffect, useMemo, useState } from 'react';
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
  BabyBanana,
  BananaClimbLogo,
  BuddyBananas,
  Button,
  Card,
  ClimberBanana,
  ConfirmDialog,
  haptic,
  useToast,
} from '@/ui';
import BackupResultSheet from '@/pages/Settings/BackupResultSheet';
import s from './Home.module.css';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function shortDateCn(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日 · ${weekdayCn(dateStr)}`;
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
  if (pct >= 80) return '手感火热！';
  if (pct >= 60) return '状态在线！';
  if (pct >= 40) return '继续加油！';
  return '蓄力突破！';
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
  const loadDemo = useStore((st) => st.loadDemo);
  const exportJSON = useStore((st) => st.exportJSON);
  const navigate = useNavigate();
  const toast = useToast();

  const [demoAsk, setDemoAsk] = useState(false);
  const [backupMeta, setBackupMeta] = useState(() => readBackupMeta());
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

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
  const activeProjects = useMemo(
    () => deriveProjects(sessions, routeSets, routes).active.slice(0, 3),
    [sessions, routeSets, routes],
  );

  const hasData = sessions.length > 0;
  const latestSession = sessions[0] ?? null;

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
    if (!active) startSession(defaultGym ? { gym: defaultGym } : undefined);
    navigate('/log');
  };

  const onDemoTrigger = () => {
    if (!hasData) {
      haptic('success');
      loadDemo();
      toast('演示数据已载入 · 欢迎来到岩记！', { tone: 'flash' });
      return;
    }
    setDemoAsk(true);
  };

  const onDemoConfirm = () => {
    setDemoAsk(false);
    haptic('success');
    loadDemo();
    toast('演示数据已载入 · 随便逛逛', { tone: 'flash' });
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
      {/* ========== 第一段 · 品牌顶栏 ========== */}
      <header className={s.header}>
        <div className={s.topBar}>
          <BananaClimbLogo size="md" kicker="MULTI-SPORT JOURNAL" />
          <Link
            to="/stats"
            className={s.rankPill}
            onClick={() => haptic('light')}
            aria-label={`当前成长等级：${rank.tier.title} Lv.${rank.tier.level}，点击查看统计`}
          >
            <span
              className={s.rankDot}
              style={{ background: rank.tier.accent }}
              aria-hidden="true"
            />
            <span className={s.rankTitle}>{rank.tier.title}</span>
            <span className={s.rankLv}>Lv.{rank.tier.level}</span>
          </Link>
        </div>

        <div className={s.greetingBlock}>
          <h1 className={s.greeting}>今天想练哪一项？</h1>
          <p className={s.tagline}>攀岩 · 跑步 · 健身 · 骑行 · 徒步 · 游泳，把进步写进动记。</p>
        </div>

        {/* 6 项运动快捷速启条（点击直接进入对应运动专属记录与统计） */}
        <nav className={s.sportQuickBar} aria-label="多运动快速切换">
          <Link to="/log" className={`${s.sportQuickChip} ${s.sportQuickChipOn}`} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#F0B900' }} aria-hidden="true" />
            <span>攀岩</span>
          </Link>
          <Link to="/sports?focus=running" className={s.sportQuickChip} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#FF621F' }} aria-hidden="true" />
            <span>跑步</span>
          </Link>
          <Link to="/sports?focus=fitness" className={s.sportQuickChip} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#7C3AED' }} aria-hidden="true" />
            <span>健身</span>
          </Link>
          <Link to="/sports?focus=cycling" className={s.sportQuickChip} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#0062CC' }} aria-hidden="true" />
            <span>骑行</span>
          </Link>
          <Link to="/sports?focus=hiking" className={s.sportQuickChip} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#14A85D' }} aria-hidden="true" />
            <span>徒步</span>
          </Link>
          <Link to="/sports?focus=swimming" className={s.sportQuickChip} onClick={() => haptic('light')}>
            <span className={s.sportQuickDot} style={{ background: '#0891B2' }} aria-hidden="true" />
            <span>游泳</span>
          </Link>
        </nav>
      </header>

      {/* ========== 第二段 · 品牌主视觉插画 + 有趣主操作卡 ========== */}
      <section aria-label="今日攀岩任务">
        <Card variant="banana" pad="none" className={s.missionCard}>
          {/* 柔和彩色岩点微背景 */}
          <div className={s.holdsBackdrop} aria-hidden="true">
            <span className={`${s.holdBlob} ${s.holdGreen}`} />
            <span className={`${s.holdBlob} ${s.holdCoral}`} />
            <span className={`${s.holdBlob} ${s.holdSky}`} />
            <span className={`${s.holdBlob} ${s.holdCream}`} />
          </div>

          <div className={s.missionStage}>
            <div className={s.missionCopy}>
              {active ? (
                <span className={`${s.missionPill} ${s.missionPillLive}`}>
                  <span className={s.liveDot} aria-hidden="true" />
                  <span>LIVE · 正在上墙</span>
                </span>
              ) : (
                <span className={s.missionPill}>TODAY&apos;S MISSION</span>
              )}

              <h2 className={s.missionTitle}>
                {active ? (active.gym || '正在上墙！') : '今天，去上墙！'}
              </h2>
              <p className={s.missionSub}>
                {active
                  ? `已攀爬 ${activeMinutes} 分钟 · 本场 ${active.climbs.length} 条线`
                  : defaultGym
                    ? `默认带入「${defaultGym}」· 进场可随时切换`
                    : '记录今天的每一次尝试和突破。'}
              </p>
            </div>

            <div className={s.mascotStage} aria-hidden="true">
              <ClimberBanana size={138} floating className={s.climberMascot} />
            </div>
          </div>

          <button
            type="button"
            className={s.missionCta}
            onClick={onStart}
          >
            <span className={s.ctaBadge} aria-hidden="true">CLIMB!</span>
            <span className={s.ctaText}>
              {active ? '继续上墙 →' : '开始攀岩 →'}
            </span>
          </button>
        </Card>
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
      <section className={s.section} aria-label="我的攀岩战绩">
        <div className={s.secHead}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>我的攀岩战绩</h2>
            <span className={s.monthPill}>
              {useMonthScope || !hasData ? `本月 · ${monthNum}月` : '全部累计'}
            </span>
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
        ) : (
          <Card variant="raised" pad="none" className={s.onboardingCard}>
            <div className={s.onboardingTop}>
              <div className={s.babyWrap} aria-hidden="true">
                <BabyBanana size={112} floating />
              </div>
              <div className={s.onboardingCopy}>
                <span className={s.onboardingTag}>ROOKIE GUIDE</span>
                <h3 className={s.onboardingTitle}>小岩猴新手引导</h3>
                <p className={s.onboardingText}>
                  上墙记下第一条线，就能点亮你的 2×2 战绩拼贴与岩猴成长等级！
                </p>
              </div>
            </div>
            <div className={s.onboardingActions}>
              <Button variant="primary" size="md" full onClick={onStart}>
                开始第一次攀岩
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

      {/* ========== 第四段 · 最近一次冒险 + 搭子快捷入口 ========== */}
      <section className={s.section} aria-label="最近一次冒险">
        <div className={s.secHead}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>最近一次冒险</h2>
          </div>
          {hasData && (
            <Link
              to="/history"
              className={s.secLink}
              onClick={() => haptic('light')}
            >
              <span>全部记录 →</span>
            </Link>
          )}
        </div>

        {latestSession && latestMeta ? (
          <Link
            to={`/session/${latestSession.id}`}
            className={s.adventureCard}
            onClick={() => haptic('light')}
          >
            <div className={s.adventureMain}>
              <div className={s.adventureTop}>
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
            to="/log"
            className={s.adventureEmpty}
            onClick={() => haptic('light')}
          >
            <div className={s.adventureEmptyBody}>
              <span className={s.adventureEmptyTitle}>首场冒险等你解锁</span>
              <span className={s.adventureEmptySub}>去记下第一条岩壁线路吧</span>
            </div>
            <span className={s.adventureChev}>{ChevronRight}</span>
          </Link>
        )}

        {/* 多运动智能中心横向入口卡 */}
        <Link
          to="/sports"
          className={s.buddyBanner}
          onClick={() => haptic('light')}
        >
          <span className={s.buddyArt} aria-hidden="true">
            <ClimberBanana size={62} />
          </span>
          <div className={s.buddyCopy}>
            <span className={s.buddyTitle}>多运动智能中心</span>
            <span className={s.buddySub}>跑步 · 健身 · 骑行 · 徒步 · 游泳 · 手表自动同步</span>
          </div>
          <span className={s.buddyGo}>
            <span>进入</span>
            {ChevronRight}
          </span>
        </Link>

        {/* 岩猴搭子社区横向小横幅卡 */}
        <Link
          to="/community"
          className={s.buddyBanner}
          onClick={() => haptic('light')}
        >
          <span className={s.buddyArt} aria-hidden="true">
            <BuddyBananas size={64} />
          </span>
          <div className={s.buddyCopy}>
            <span className={s.buddyTitle}>岩猴搭子社区</span>
            <span className={s.buddySub}>晒战绩 · 岩馆排行 · 约攀局 · 搭子互导</span>
          </div>
          <span className={s.buddyGo}>
            <span>逛逛</span>
            {ChevronRight}
          </span>
        </Link>
      </section>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据？"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话，先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={onDemoConfirm}
      />

      <BackupResultSheet
        open={exportResult !== null}
        ok={exportResult?.ok ?? true}
        json={exportResult?.json ?? ''}
        onClose={() => setExportResult(null)}
        onRetry={onBackup}
      />
    </div>
  );
}
