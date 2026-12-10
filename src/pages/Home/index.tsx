import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, splitYM, toDateStr, weekdayCn } from '@/lib/date';
import { monthStats } from '@/lib/stats';
import {
  describeBackupStatus,
  downloadBackup,
  readBackupMeta,
  shouldRemindBackup,
  writeBackupMeta,
} from '@/lib/backup';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SectionHeader,
  StatTile,
  useToast,
} from '@/ui';
import BackupResultSheet from '@/pages/Settings/BackupResultSheet';
import s from './Home.module.css';

const pct = (n: number) => `${Math.round(n * 100)}%`;

function greetingNow(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return '早安，去攀岩';
  if (h >= 12 && h < 18) return '下午好，去攀岩';
  return '晚上好，去攀岩';
}

/** V5 首页：一屏分明三件事 —— 今天、本月（唯一焦点卡）、上次。 */
export default function HomePage() {
  const sessions = useStore((st) => st.sessions);
  const activeId = useStore((st) => st.activeSessionId);
  const startSession = useStore((st) => st.startSession);
  const loadDemo = useStore((st) => st.loadDemo);
  const exportJSON = useStore((st) => st.exportJSON);
  const navigate = useNavigate();
  const toast = useToast();

  const [demoAsk, setDemoAsk] = useState(false);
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
    toast('演示数据已载入 · 随便逛', { tone: 'flash' });
  };

  const rate = stat.climbs > 0 ? pct(stat.sendRate) : '—';
  const hardestLabel = stat.hardestSend === null ? '—' : `V${stat.hardestSend}`;

  const latestSends = latest ? latest.climbs.filter((c) => c.result !== 'project').length : 0;
  const latestFlashes = latest ? latest.climbs.filter((c) => c.result === 'flash').length : 0;

  return (
    <div className={s.page}>
      <PageHeader
        kicker="SEND IT."
        title={greetingNow()}
        subtitle="记录每一次尝试和突破"
      />

      {/* ---------- ① 今天 ---------- */}
      <section className={s.block} aria-label="今天">
        <SectionHeader
          title="今天"
          meta={active ? '进行中' : undefined}
        />
        <Button
          variant="primary"
          size="lg"
          full
          onClick={onStart}
          leading={active ? <span className={s.liveDot} aria-hidden="true" /> : undefined}
          trailing={<span aria-hidden="true">{active ? '→' : '↗'}</span>}
        >
          {active ? `继续记录 · 已记 ${active.climbs.length} 条` : '开始攀岩'}
        </Button>
      </section>

      {/* ---------- ② 本月（唯一焦点卡） ---------- */}
      <section className={s.block} aria-label="本月">
        {stat.climbs > 0 ? (
          <Card variant="paper" pad="md">
            <SectionHeader
              title="本月"
              meta={monthLabel}
              onPaper
              action={
                <Link to={`/report/${ym}`} className={s.reportLink}>
                  月报 →
                </Link>
              }
            />
            <div className={s.monthGrid}>
              <StatTile
                value={stat.sessions}
                label="次数"
                surface="plain"
                onPaper
                size="lg"
              />
              <StatTile
                value={stat.sends}
                label="完攀"
                tone="flash"
                surface="plain"
                onPaper
                size="lg"
              />
              <StatTile
                value={hardestLabel}
                label="最高难度"
                surface="plain"
                onPaper
                size="lg"
              />
            </div>
            <p className={s.monthFoot}>
              完攀率 {rate} · {stat.flashes} FLASH · {stat.attempts} 次尝试
            </p>
          </Card>
        ) : (
          <>
            <SectionHeader
              title="本月"
              meta={monthLabel}
              action={
                hasData ? (
                  <Link to={`/report/${ym}`} className={s.darkLink}>
                    月报 →
                  </Link>
                ) : undefined
              }
            />
            <EmptyState
              title={hasData ? '这个月还没开张' : '战绩本还是空的'}
              description={
                hasData
                  ? '上次的记录在下面，今天去爬一条新的。'
                  : '先去爬第一条线，本月数字会自己填上来。'
              }
              secondaryLabel={!hasData ? '先看看演示数据' : undefined}
              onSecondary={!hasData ? () => setDemoAsk(true) : undefined}
            />
          </>
        )}
      </section>

      {/* ---------- 备份提醒（仅真实数据 ≥20 条且到期时显示） ---------- */}
      {remindBackup && (
        <aside aria-label="备份提醒">
          <Card variant="raised" pad="md" className={s.backupCard}>
            <div className={s.backupBody}>
              <p className={s.backupTitle}>{totalClimbs} 条线路只存在这台手机里</p>
              <p className={s.backupStatus}>{describeBackupStatus(backupMeta, totalClimbs)}</p>
            </div>
            <div className={s.backupActions}>
              <Button variant="secondary" size="md" onClick={onBackup}>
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

      {/* ---------- ③ 上次（普通卡） ---------- */}
      <section className={s.block} aria-label="上次">
        <SectionHeader
          title="上次"
          action={
            latest ? (
              <Link to="/history" className={s.darkLink}>
                全部 →
              </Link>
            ) : undefined
          }
        />
        {latest ? (
          <Card variant="raised" pad="none">
            <Link to={`/session/${latest.id}`} className={s.recentLink}>
              <div className={s.recentTop}>
                <span className={s.recentDate}>
                  {latest.date} · {weekdayCn(latest.date)}
                </span>
                <span className={s.recentChev} aria-hidden="true">›</span>
              </div>
              <p className={s.recentGym}>{latest.gym ?? '不知名岩馆'}</p>
              <p className={s.recentMeta}>
                <span>{latest.climbs.length} 条</span>
                <span>{latestSends} 完攀</span>
                {latestFlashes > 0 && <span className={s.recentFlash}>{latestFlashes} FLASH</span>}
              </p>
            </Link>
          </Card>
        ) : (
          <Card variant="raised" pad="md">
            <p className={s.recentEmpty}>还没有攀岩记录，记完第一场会出现在这里。</p>
          </Card>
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
