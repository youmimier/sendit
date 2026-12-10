import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, splitYM, toDateStr, weekStart, weekdayCn } from '@/lib/date';
import { monthStats, totals } from '@/lib/stats';
import {
  describeBackupStatus,
  downloadBackup,
  readBackupMeta,
  shouldRemindBackup,
  writeBackupMeta,
} from '@/lib/backup';
import type { Grade, Session } from '@/types';
import {
  BigBananaHeroArt,
  BigBananaMark,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  GradeBadge,
  haptic,
  useToast,
} from '@/ui';
import BackupResultSheet from '@/pages/Settings/BackupResultSheet';
import s from './Home.module.css';

const RING_R = 40;
const RING_C = 2 * Math.PI * RING_R;

function greetingNow(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return '早安，今天去哪爬？';
  if (h >= 12 && h < 18) return '下午好，去爬几条？';
  return '晚上好，来场夜爬？';
}

function todayCnLabel(): string {
  const d = new Date();
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weekdayCn(toDateStr(d))}`;
}

function shortDateCn(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d} ${weekdayCn(dateStr)}`;
}

function sessionBestGrade(session: Session): Grade | null {
  let bestSend: Grade | null = null;
  let bestAny: Grade | null = null;
  for (const c of session.climbs) {
    if (bestAny === null || c.grade > bestAny) bestAny = c.grade;
    if (c.result !== 'project' && (bestSend === null || c.grade > bestSend)) {
      bestSend = c.grade;
    }
  }
  return bestSend ?? bestAny;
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

const ArrowRight = (
  <svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true">
    <path
      d="M4.5 10H15.5M15.5 10L10.75 5.25M15.5 10L10.75 14.75"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** 首页：Apple Large Header + 大香蕉阳光英雄卡 + Apple Fitness 进度环概览卡 + Inset Grouped 最近记录。 */
export default function HomePage() {
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const loadDemo = useStore((st) => st.loadDemo);
  const exportJSON = useStore((st) => st.exportJSON);
  const navigate = useNavigate();
  const toast = useToast();
  const ringGradId = useId().replace(/:/g, '');

  const [demoAsk, setDemoAsk] = useState(false);
  const [backupMeta, setBackupMeta] = useState(() => readBackupMeta());
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);
  const [ringReady, setRingReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const active = sessions.find((x) => x.id === activeId && !x.endedAt);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setRingReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [active]);

  const ym = currentYM();
  const mStat = useMemo(() => monthStats(sessions, ym), [sessions, ym]);
  const allStat = useMemo(() => totals(sessions), [sessions]);
  const thisWeekStart = weekStart(toDateStr());

  const weekSummary = useMemo(() => {
    const ws = sessions.filter((x) => x.date >= thisWeekStart);
    const sends = ws.reduce(
      (sum, x) => sum + x.climbs.filter((c) => c.result !== 'project').length,
      0,
    );
    return { sessions: ws.length, sends };
  }, [sessions, thisWeekStart]);

  const hasData = sessions.length > 0;
  const recentSessions = useMemo(() => sessions.slice(0, 3), [sessions]);
  const monthCnTitle = `${splitYM(ym).month}月`;

  // 若本月有记录则展示本月，若本月尚未开张但有历史则展示累计，确保卡片始终饱满清晰
  const useMonthScope = mStat.climbs > 0;
  const scopeStat = useMonthScope ? mStat : allStat;
  const scopeLabel = useMonthScope ? `${monthCnTitle}战绩` : '累计战绩';

  const sendRate = scopeStat.climbs > 0 ? scopeStat.sendRate : 0;
  const ringOffset = RING_C * (1 - (ringReady ? sendRate : 0));
  const ratePct = Math.round(sendRate * 100);
  const hardestLabel = scopeStat.hardestSend === null ? '—' : `V${scopeStat.hardestSend}`;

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

  const onStart = () => {
    haptic('medium');
    if (!active) startSession();
    navigate('/log');
  };

  const onDemoTrigger = () => {
    if (!hasData) {
      haptic('success');
      loadDemo();
      toast('演示数据已载入 · 随便逛逛', { tone: 'flash' });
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

  const idleSubText = weekSummary.sessions > 0
    ? `本周已爬 ${weekSummary.sessions} 场 · 完攀 ${weekSummary.sends} 条，保持手感`
    : hasData
      ? `累计 ${allStat.sessions} 场战绩，这周去岩馆开张吧`
      : '记录每一次起步、尝试与突破';

  return (
    <div className={s.page}>
      {/* ---------- 顶部 Apple Large Header ---------- */}
      <header className={s.header}>
        <div className={s.brandRow}>
          <BigBananaMark size={28} />
          <span className={s.brandName}>SEND IT.</span>
          <span className={s.brandSep} aria-hidden="true">·</span>
          <span className={s.dateLabel}>{todayCnLabel()}</span>
        </div>
        <h1 className={s.greeting}>{greetingNow()}</h1>
      </header>

      {/* ---------- ① 大香蕉阳光英雄卡 ---------- */}
      <section aria-label="开始攀爬">
        <Card variant="banana" pad="none" className={s.heroCard}>
          <BigBananaHeroArt className={s.heroArtWrap} />

          <div className={s.heroContent}>
            {active ? (
              <>
                <span className={`${s.heroPill} ${s.heroPillLive}`}>
                  <span className={s.liveDot} aria-hidden="true" />
                  <span>攀爬进行中 · {activeMinutes} 分钟</span>
                </span>
                <h2 className={s.heroTitle}>
                  {active.gym ? active.gym : '正在岩馆开爬'}
                </h2>
                <p className={s.heroSub}>
                  本场已记 {active.climbs.length} 条线 · 点击回到记录台
                </p>
              </>
            ) : (
              <>
                <span className={s.heroPill}>
                  <span>
                    {weekSummary.sessions > 0
                      ? `本周第 ${weekSummary.sessions + 1} 场准备就绪`
                      : '大香蕉抱石战绩本'}
                  </span>
                </span>
                <h2 className={s.heroTitle}>上墙，把线拿下</h2>
                <p className={s.heroSub}>{idleSubText}</p>
              </>
            )}
          </div>

          <div className={s.heroActionRow}>
            <Button
              variant="dark"
              size="lg"
              onClick={onStart}
              trailing={ArrowRight}
              className={s.heroCta}
            >
              {active ? '继续记录' : '开始攀爬'}
            </Button>
          </div>
        </Card>
      </section>

      {/* ---------- ② Apple Fitness 风格数据概览卡 ---------- */}
      <section className={s.block} aria-label="数据概览">
        <div className={s.secBar}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>数据概览</h2>
            <span className={s.secMeta}>{scopeLabel}</span>
          </div>
          {hasData && (
            <Link
              to={`/report/${ym}`}
              className={s.secLink}
              onClick={() => haptic('light')}
            >
              <span>月报</span>
              {ChevronRight}
            </Link>
          )}
        </div>

        <Card variant="raised" pad="md" className={s.fitnessCard}>
          <div className={s.fitnessTop}>
            <div
              className={s.ringBox}
              role="img"
              aria-label={`完攀率 ${ratePct}%`}
            >
              <svg className={s.ringSvg} viewBox="0 0 98 98" aria-hidden="true">
                <defs>
                  <linearGradient id={`ring-${ringGradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFE138" />
                    <stop offset="55%" stopColor="#FFD000" />
                    <stop offset="100%" stopColor="#FF9F0A" />
                  </linearGradient>
                </defs>
                <circle className={s.ringTrack} cx="49" cy="49" r={RING_R} />
                <circle
                  className={s.ringArc}
                  cx="49"
                  cy="49"
                  r={RING_R}
                  stroke={`url(#ring-${ringGradId})`}
                  strokeDasharray={RING_C}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className={s.ringCenter}>
                <span className={s.ringPct}>{scopeStat.climbs > 0 ? `${ratePct}%` : '0%'}</span>
                <span className={s.ringLabel}>完攀率</span>
              </div>
            </div>

            <div className={s.fitnessPrimary}>
              <div className={s.metricLine}>
                <span className={s.metricTitle}>完攀 / 总条数</span>
                <span className={s.metricValWrap}>
                  <span className={s.metricVal}>{scopeStat.sends}</span>
                  <span className={s.metricValSub}>/ {scopeStat.climbs} 条</span>
                </span>
              </div>
              <div className={s.metricLine}>
                <span className={s.metricTitle}>最高完攀</span>
                <span
                  className={`${s.gradePill} ${
                    scopeStat.hardestSend === null ? s.gradePillEmpty : ''
                  }`}
                >
                  {hardestLabel}
                </span>
              </div>
            </div>
          </div>

          <div className={s.fitnessFooter}>
            <div className={s.footCell}>
              <span className={s.footNum}>
                {weekSummary.sessions}
                <span className={s.footUnit}>场</span>
              </span>
              <span className={s.footLabel}>本周攀爬</span>
            </div>
            <div className={s.footCell}>
              <span className={s.footNum}>
                {allStat.sessions}
                <span className={s.footUnit}>场</span>
              </span>
              <span className={s.footLabel}>累计场次</span>
            </div>
            <div className={s.footCell}>
              <span className={`${s.footNum} ${scopeStat.flashes > 0 ? s.footNumFlash : ''}`}>
                {scopeStat.flashes}
                <span className={s.footUnit}>条</span>
              </span>
              <span className={s.footLabel}>FLASH</span>
            </div>
          </div>
        </Card>
      </section>

      {/* ---------- 备份提醒（仅真实数据 ≥20 条且到期时显示） ---------- */}
      {remindBackup && (
        <aside aria-label="备份提醒">
          <Card variant="raised" pad="md" className={s.backupCard}>
            <div className={s.backupHead}>
              <span className={s.backupSquircle} aria-hidden="true">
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

      {/* ---------- ③ 最近记录（Apple Inset Grouped 列表） ---------- */}
      <section className={s.block} aria-label="最近记录">
        <div className={s.secBar}>
          <div className={s.secLeft}>
            <h2 className={s.secTitle}>最近记录</h2>
            {hasData && <span className={s.secMeta}>近 {recentSessions.length} 场</span>}
          </div>
          {hasData && (
            <Link
              to="/history"
              className={s.secLink}
              onClick={() => haptic('light')}
            >
              <span>全部</span>
              {ChevronRight}
            </Link>
          )}
        </div>

        {hasData ? (
          <Card variant="raised" pad="none" className={s.groupedCard}>
            {recentSessions.map((session) => {
              const sends = session.climbs.filter((c) => c.result !== 'project').length;
              const flashes = session.climbs.filter((c) => c.result === 'flash').length;
              const best = sessionBestGrade(session);

              return (
                <Link
                  key={session.id}
                  to={`/session/${session.id}`}
                  className={s.sessionItem}
                  onClick={() => haptic('light')}
                >
                  {best !== null ? (
                    <GradeBadge grade={best} size="md" className={s.sessionGrade} />
                  ) : (
                    <span className={s.sessionGradeEmpty}>—</span>
                  )}
                  <div className={s.sessionMain}>
                    <div className={s.sessionGymRow}>
                      <p className={s.sessionGym}>{session.gym ?? '抱石馆'}</p>
                      <span className={s.sessionDate}>{shortDateCn(session.date)}</span>
                    </div>
                    <p className={s.sessionMeta}>
                      <span>{session.climbs.length} 条</span>
                      <span className={s.sessionDot} aria-hidden="true">·</span>
                      <span>{sends} 完攀</span>
                      {flashes > 0 && (
                        <>
                          <span className={s.sessionDot} aria-hidden="true">·</span>
                          <span className={s.sessionFlash}>{flashes} FLASH</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className={s.sessionChev}>{ChevronRight}</span>
                </Link>
              );
            })}
          </Card>
        ) : (
          <EmptyState
            className={s.emptyCard}
            title="还没有攀爬记录"
            description="开始你的第一场抱石，或载入 16 周演示数据立刻体验战报、图表与成就。"
            actionLabel="载入演示数据"
            onAction={onDemoTrigger}
            secondaryLabel="前往设置"
            secondaryTo="/settings"
          />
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
