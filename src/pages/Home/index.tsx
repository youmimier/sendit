import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, monthCn, splitYM, toDateStr, weekdayCn } from '@/lib/date';
import { monthStats } from '@/lib/stats';
import { describeBackupStatus, downloadBackup, readBackupMeta, shouldRemindBackup, writeBackupMeta } from '@/lib/backup';
import Button from '@/ui/Button';
import GradeBadge from '@/ui/GradeBadge';
import ConfirmDialog from '@/ui/ConfirmDialog';
import { useToast } from '@/ui/Toast';
import BackupResultSheet from '@/pages/Settings/BackupResultSheet';
import s from './Home.module.css';

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** V5 首页：精炼品牌栏 + 玄武岩攀岩启动卡 + 本月战绩 Bento + 快捷入口 + 最近一次。 */
export default function HomePage() {
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const loadDemo = useStore((st) => st.loadDemo);
  const navigate = useNavigate();
  const toast = useToast();
  const [demoAsk, setDemoAsk] = useState(false);
  const exportJSON = useStore((st) => st.exportJSON);
  const [backupMeta, setBackupMeta] = useState(() => readBackupMeta());
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);

  const ym = currentYM();
  const stat = useMemo(() => monthStats(sessions, ym), [sessions, ym]);
  const active = sessions.find((x) => x.id === activeId && !x.endedAt);
  const latest = sessions[0];
  const hasData = sessions.length > 0;
  const monthLabel = `${splitYM(ym).year}.${String(splitYM(ym).month).padStart(2, '0')}`;

  const totalClimbs = useMemo(() => sessions.reduce((n, x) => n + x.climbs.length, 0), [sessions]);
  const isDemo = sessions.some((x) => x.id.startsWith('demo-'));
  const remindBackup = shouldRemindBackup({ climbs: totalClimbs, isDemo, now: Date.now() }, backupMeta);

  const onBackup = () => {
    const json = exportJSON();
    try {
      setBackupMeta(downloadBackup(json, `sendit-${toDateStr()}.json`, totalClimbs));
      setExportResult({ ok: true, json });
    } catch {
      setExportResult({ ok: false, json });
    }
  };
  const onSnooze = () => setBackupMeta(writeBackupMeta({ dismissedAt: Date.now() }));

  const onStart = () => {
    if (!active) startSession();
    navigate('/log');
  };

  const onDemoConfirm = () => {
    setDemoAsk(false);
    loadDemo();
    toast('演示数据已载入 · 随便逛', { tone: 'orange' });
  };

  const rate = stat.climbs > 0 ? pct(stat.sendRate) : '—';
  const hardest = stat.hardestSend;
  const latestSends = latest ? latest.climbs.filter((c) => c.result !== 'project').length : 0;
  const latestFlashes = latest ? latest.climbs.filter((c) => c.result === 'flash').length : 0;
  const latestHardest = useMemo(() => {
    if (!latest) return null;
    const sent = latest.climbs.filter((c) => c.result !== 'project');
    return sent.length > 0 ? Math.max(...sent.map((c) => c.grade)) : null;
  }, [latest]);

  return (
    <div className={s.page}>
      <header className={s.topbar}>
        <div className={s.brandGroup}>
          <h1 className={s.brand}>
            SEND IT<span className={s.brandDot}>.</span>
          </h1>
          <span className={s.brandCn}>岩记</span>
        </div>
        <Link to="/settings" className={s.gear} aria-label="设置">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path
              d="M12 3v2.5M12 18.5V21M21 12h-2.5M5.5 12H3M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8M18.4 18.4l-1.8-1.8M7.4 7.4 5.6 5.6"
              stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"
            />
          </svg>
        </Link>
      </header>

      <section className={s.heroCard} aria-label="开始攀岩">
        <svg className={s.topoBg} viewBox="0 0 360 180" fill="none" aria-hidden="true">
          <path d="M-20 140C40 100 95 155 165 110C235 65 280 20 380 48" stroke="currentColor" strokeWidth="1" />
          <path d="M-20 165C55 122 115 170 190 125C265 80 300 42 380 72" stroke="currentColor" strokeWidth="1" />
          <path d="M20 195C95 148 150 184 225 140C295 98 325 68 390 98" stroke="currentColor" strokeWidth="1" />
        </svg>

        <div className={s.heroTop}>
          {active ? (
            <span className={s.livePill}>
              <span className={s.activeDot} aria-hidden="true" />
              进行中 · 已记 {active.climbs.length} 条
            </span>
          ) : (
            <span className={s.heroKicker}>CLIMBING JOURNAL · {monthLabel}</span>
          )}
          {hasData && (
            <span className={s.heroCount}>
              {sessions.length} 场
            </span>
          )}
        </div>

        <p className={s.tagline}>
          {active ? (active.gym || '正在攀岩中') : '今天，去攀岩。'}
        </p>
        <p className={s.taglineSub}>
          {active
            ? '回到实时记录面板，继续记下每一条线。'
            : '记录每一次尝试与完攀，月底自动长成战报。'}
        </p>

        <div className={s.heroAction}>
          <Button
            variant="neon"
            size="lg"
            full
            onClick={onStart}
            trailing={<span aria-hidden="true">↗</span>}
          >
            {active ? '继续攀岩' : '开始攀岩'}
          </Button>
        </div>
      </section>

      {remindBackup && (
        <section className={s.backup} aria-label="备份提醒">
          <div className={s.backupText}>
            <p className={s.backupLine}>数据仅保存在本机，建议定期备份</p>
            <p className={s.backupStatus}>{describeBackupStatus(backupMeta, totalClimbs)}</p>
          </div>
          <div className={s.backupBtns}>
            <button type="button" className={s.backupBtn} onClick={onBackup}>导出</button>
            <button type="button" className={s.backupLater} onClick={onSnooze}>稍后</button>
          </div>
        </section>
      )}

      <section className={s.month} aria-labelledby="month-title">
        <div className={s.secHead}>
          <div>
            <span className={s.secKicker}>MONTHLY SUMMARY</span>
            <h2 id="month-title" className={s.secTitle}>本月战绩</h2>
          </div>
          <Link to={`/report/${ym}`} className={s.secPill}>
            {monthCn(ym)}月报 →
          </Link>
        </div>

        {stat.climbs > 0 ? (
          <>
            <div className={s.nums}>
              <div className={s.num}>
                <span className={s.numVal}>{stat.sends}</span>
                <span className={s.numLabel}>完攀</span>
              </div>
              <div className={s.num}>
                <span className={`${s.numVal} ${s.numSend}`}>{rate}</span>
                <span className={s.numLabel}>完攀率</span>
              </div>
              <div className={s.num}>
                <span className={s.gradeSlot}>
                  {hardest === null
                    ? <span className={s.dash}>—</span>
                    : <GradeBadge grade={hardest} size="md" flat />}
                </span>
                <span className={s.numLabel}>最高完攀</span>
              </div>
            </div>
            <p className={s.footNote}>
              <span>本月已爬 {stat.sessions} 次</span>
              <span>·</span>
              <span>共 {stat.climbs} 条</span>
              {stat.flashes > 0 && (
                <>
                  <span>·</span>
                  <span className={s.flashInline}>{stat.flashes} FLASH</span>
                </>
              )}
            </p>
          </>
        ) : (
          <div className={s.emptyMonth}>
            <p className={s.emptyTitle}>{hasData ? '本月还没开张' : '战绩本还是空的'}</p>
            <p className={s.emptyText}>
              {hasData ? '进馆爬一条，这个月的数字就开始跳动。' : '去爬第一条线，或者先载入一份演示战绩逛逛。'}
            </p>
            {!hasData && (
              <button type="button" className={s.demoBtn} onClick={() => setDemoAsk(true)}>
                载入演示数据 →
              </button>
            )}
          </div>
        )}
      </section>

      <section className={s.quickGrid} aria-label="快捷入口">
        <Link to="/calendar" className={s.quickCard}>
          <span className={s.quickIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="16" rx="3" />
              <path d="M8 3v4M16 3v4M3 10h18" />
            </svg>
          </span>
          <span className={s.quickTitle}>换线日历</span>
          <span className={s.quickDesc}>追踪常去岩馆墙面</span>
        </Link>

        <Link to="/insights" className={s.quickCard}>
          <span className={s.quickIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 17l5-5 4 3 7-8" />
              <path d="M16 7h4v4" />
            </svg>
          </span>
          <span className={s.quickTitle}>能力分析</span>
          <span className={s.quickDesc}>评分趋势与教练便签</span>
        </Link>
      </section>

      {latest && (
        <section className={s.recent} aria-labelledby="recent-title">
          <div className={s.secHead}>
            <h2 id="recent-title" className={s.recentSecTitle}>最近一次</h2>
            <Link to="/history" className={s.recentMore}>全部历史 →</Link>
          </div>
          <Link to={`/session/${latest.id}`} className={s.recentCard}>
            <div className={s.recentTop}>
              <div className={s.recentTitleWrap}>
                <span className={s.recentGym}>{latest.gym || '未命名岩馆'}</span>
                <span className={s.recentDate}>
                  {latest.date.replace(/-/g, '.')} · {weekdayCn(latest.date)}
                </span>
              </div>
              {latestHardest !== null && <GradeBadge grade={latestHardest} size="sm" flat />}
            </div>
            <div className={s.recentStats}>
              <span className={s.recentPill}><b>{latest.climbs.length}</b> 条线路</span>
              <span className={s.recentPill}><b>{latestSends}</b> 完攀</span>
              {latestFlashes > 0 && <span className={`${s.recentPill} ${s.recentPillFlash}`}><b>{latestFlashes}</b> FLASH</span>}
              <span className={s.recentGo} aria-hidden="true">→</span>
            </div>
          </Link>
        </section>
      )}

      <footer className={s.foot}>
        <span className={s.footMono}>SEND IT. · 本地优先，离线可用</span>
        <Link to="/settings" className={s.footLink}>数据与备份 →</Link>
      </footer>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份 16 周的示例战绩预览所有页面。不会上传任何数据。"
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
