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

/** 首页:一屏之内只看三件事 —— 开始攀岩、本月数字、最近一次。 */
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
    startSession();
    navigate('/log');
  };

  const onDemoConfirm = () => {
    setDemoAsk(false);
    loadDemo();
    toast('演示数据已载入 · 随便逛', { tone: 'orange' });
  };

  const rate = stat.climbs > 0 ? pct(stat.sendRate) : '—';
  const hardest = stat.hardestSend;

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div className={s.topbar}>
          <span className={s.kicker}>SEND IT. · 岩记</span>
          <Link to="/settings" className={s.gear} aria-label="设置">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <path
                d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="square"
              />
            </svg>
          </Link>
        </div>
        <h1 className={s.brand}>
          SEND
          <br />
          IT<span className={s.brandDot}>.</span>
        </h1>
      </header>

      {/* ---------- 开始攀岩 ---------- */}
      <section className={s.ctaBlock} aria-label="开始攀岩">
        {active && (
          <Link to="/log" className={s.activeRow}>
            <span className={s.activeDot} aria-hidden="true" />
            <span>进行中 · 已记 {active.climbs.length} 条</span>
            <span className={s.activeGo} aria-hidden="true">继续 →</span>
          </Link>
        )}
        <Button
          variant="neon"
          size="lg"
          full
          shadow="paper"
          onClick={onStart}
          trailing={<span aria-hidden="true">↗</span>}
        >
          {active ? '继续攀岩' : '开始攀岩'}
        </Button>
        <p className={s.ctaNote}>3 秒一条线 · 难度 → 结果 → 记下</p>
      </section>

      {/* ---------- 本月战绩 ---------- */}
      <section className={s.month} aria-labelledby="month-title">
        <div className={s.secHead}>
          <h2 id="month-title" className={s.secTitle}>本月战绩</h2>
          <span className={s.secHint}>{monthLabel} · {monthCn(ym)}</span>
        </div>

        {stat.climbs > 0 ? (
          <>
            <div className={s.nums}>
              <div className={s.num}>
                <span className={s.numVal}>{stat.sessions}</span>
                <span className={s.numLabel}>攀岩次数</span>
              </div>
              <div className={s.num}>
                <span className={`${s.numVal} ${s.numAccent}`}>{rate}</span>
                <span className={s.numLabel}>完攀率</span>
              </div>
              <div className={s.num}>
                <span className={s.gradeSlot}>
                  {hardest === null ? <span className={s.dash}>—</span> : <GradeBadge grade={hardest} size="lg" />}
                </span>
                <span className={s.numLabel}>最高完攀</span>
              </div>
            </div>
            <p className={s.footNote}>
              {stat.sends} 条完攀 · {stat.flashes} 次 FLASH · {stat.attempts} 次尝试
            </p>
          </>
        ) : (
          <div className={s.emptyMonth}>
            <p className={s.emptyTitle}>{hasData ? '这个月还没开张' : '战绩本还是空的'}</p>
            <p className={s.emptyText}>
              {hasData ? '上一次的记录在下面,去爬一条新的。' : '先去爬一条线,数字会自己填上来。'}
            </p>
            {!hasData && (
              <button type="button" className={s.textBtn} onClick={() => setDemoAsk(true)}>
                先看看演示数据 →
              </button>
            )}
          </div>
        )}
      </section>

      {/* ---------- 本月战报 ---------- */}
      <Link to={`/report/${ym}`} className={s.linkRow}>
        <span className={s.linkText}>本月战报</span>
        <span className={s.linkSub}>{stat.climbs > 0 ? '这个月的完整故事' : '先爬几次才有料'}</span>
        <span className={s.linkArrow} aria-hidden="true">→</span>
      </Link>

      {/* ---------- 备份提醒 ---------- */}
      {remindBackup && (
        <aside className={s.backup} aria-label="备份提醒">
          <div className={s.backupText}>
            <p className={s.backupLine}>{totalClimbs} 条线路只存在这台手机里</p>
            <p className={s.backupStatus}>{describeBackupStatus(backupMeta, totalClimbs)}</p>
            <button type="button" className={s.backupHelp} onClick={() => navigate('/settings#backup')}>
              备份说明
            </button>
          </div>
          <button type="button" className={s.backupBtn} onClick={onBackup}>备份</button>
          <button type="button" className={s.backupLater} onClick={onSnooze}>稍后</button>
        </aside>
      )}

      {/* ---------- 最近一次 ---------- */}
      {latest && (
        <section className={s.recent} aria-labelledby="recent-title">
          <h2 id="recent-title" className={s.secTitle}>最近一次</h2>
          <Link to={`/session/${latest.id}`} className={s.recentCard}>
            <div className={s.recentMain}>
              <span className={s.recentGym}>{latest.gym ?? '不知名岩馆'}</span>
              <span className={s.recentMeta}>{latest.date} · {weekdayCn(latest.date)}</span>
            </div>
            <div className={s.recentStats}>
              <span><b>{latest.climbs.length}</b> 条</span>
              <span><b>{latest.climbs.filter((c) => c.result !== 'project').length}</b> 完攀</span>
              <span><b>{latest.climbs.filter((c) => c.result === 'flash').length}</b> FLASH</span>
              <span className={s.recentGo} aria-hidden="true">→</span>
            </div>
          </Link>
        </section>
      )}

      <footer className={s.foot}>
        <span className={s.footMono}>SEND IT. · 数据存在本机</span>
        <Link to="/settings" className={s.footLink}>设置 →</Link>
      </footer>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话,先去设置里导出。"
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
