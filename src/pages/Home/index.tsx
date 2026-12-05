import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, monthCn, monthEn, splitYM, toDateStr, weekdayCn } from '@/lib/date';
import { monthStats } from '@/lib/stats';
import { downloadBackup, readBackupMeta, shouldRemindBackup, writeBackupMeta } from '@/lib/backup';
import Button from '@/ui/Button';
import Card from '@/ui/Card';
import GradeBadge from '@/ui/GradeBadge';
import HoldIcon from '@/ui/HoldIcon';
import Marquee from '@/ui/Marquee';
import Scribble from '@/ui/Scribble';
import Sticker from '@/ui/Sticker';
import Tape from '@/ui/Tape';
import TornEdge from '@/ui/TornEdge';
import ConfirmDialog from '@/ui/ConfirmDialog';
import { useToast } from '@/ui/Toast';
import s from './Home.module.css';

const QUIPS = [
  '又没上去?明天继续磨。',
  '这条线欠你一个 FLASH。',
  '换个角度,手点会自己长出来。',
  '别急着下来,先把呼吸找回来。',
  '今天的失败,是明天的热身。',
  '镁粉拍够了吗?开爬。',
];

const pct = (n: number) => `${Math.round(n * 100)}%`;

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

  const ym = currentYM();
  const stat = useMemo(() => monthStats(sessions, ym), [sessions, ym]);
  const active = sessions.find((x) => x.id === activeId && !x.endedAt);
  const latest = sessions[0];
  const hasData = sessions.length > 0;
  const quip = useMemo(() => QUIPS[new Date().getDate() % QUIPS.length], []);
  const monthLabel = `${splitYM(ym).year}.${String(splitYM(ym).month).padStart(2, '0')}`;

  const totalClimbs = useMemo(() => sessions.reduce((n, x) => n + x.climbs.length, 0), [sessions]);
  const isDemo = sessions.some((x) => x.id.startsWith('demo-'));
  const remindBackup = shouldRemindBackup({ climbs: totalClimbs, isDemo, now: Date.now() }, backupMeta);

  const onBackup = () => {
    setBackupMeta(downloadBackup(exportJSON(), `sendit-${toDateStr()}.json`, totalClimbs));
    toast('已备份 · 文件存好,换手机也不怕');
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
      {/* ---------- 品牌区 ---------- */}
      <header className={s.hero}>
        <div className={s.heroDots} aria-hidden="true" />
        <HoldIcon shape="hive" size={118} color="var(--c-neon)" className={s.decoHold1} />

        <div className={s.heroInner}>
          <div className={s.topbar}>
            <span className={s.kicker}>BOULDERING LOG · 战绩本</span>
            <Link to="/settings" className={s.gear} aria-label="设置">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" strokeWidth="2.4" />
                <path
                  d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"
                  stroke="currentColor" strokeWidth="2.4" strokeLinecap="square"
                />
              </svg>
            </Link>
          </div>

          <div className={s.brand}>
            <h1 className={s.brandLine}>
              SEND<span className={s.brandDot}>.</span>
            </h1>
            <div className={s.brandRow}>
              <h1 className={`${s.brandLine} ${s.brandLineAlt}`}>
                IT<span className={s.brandBang}>!</span>
              </h1>
              <span className={s.cnStamp}>岩记</span>
              <Sticker tone="orange" rotate={-7} className={s.heroSticker}>STICK IT!</Sticker>
            </div>
          </div>

          <p className={s.heroSub}>
            <span className={s.subLine}>记下每一条线。<Scribble kind="underline" color="var(--c-orange)" weight={5} /></span>
            <span className={s.heroSubEm}>月底它自己长成战报。</span>
          </p>

          {/* 开始攀岩:放在首屏,单手拇指区之上,任何数据状态下都完整可见 */}
          <div className={s.heroCta}>
            {active && (
              <Link to="/log" className={s.activeStrip}>
                <span className={s.activeDot} aria-hidden="true" />
                <span>进行中 · 已记 {active.climbs.length} 条</span>
                <span className={s.activeArrow} aria-hidden="true">→</span>
              </Link>
            )}
            <Button
              variant="neon"
              size="lg"
              full
              shadow="blue"
              onClick={onStart}
              trailing={<span aria-hidden="true">↗</span>}
            >
              {active ? '继续攀岩' : '开始攀岩'}
            </Button>
            <p className={s.ctaNote}>
              <span className={s.ctaHand}>3 秒一条线</span>
              <span className={s.ctaHandSub}>难度 → 结果 → 记下</span>
            </p>
          </div>
        </div>

        <Marquee
          className={s.heroMarquee}
          tone="neon"
          rotate={-2}
          speed={22}
          items={['SEND IT', '抓稳再走', 'FLASH 或 BUST', '岩记']}
        />
      </header>

      {/* ---------- 本月战绩 ---------- */}
      <TornEdge edge="top" color="var(--c-paper)" height={13} />
      <section className={s.monthBlock} aria-labelledby="month-title">
        <div className={s.monthHead}>
          <div>
            <h2 id="month-title" className={s.monthTitle}>本月战绩</h2>
            <span className={s.monthMeta}>{monthLabel} · {monthEn(ym)}</span>
          </div>
          {hasData && <Sticker tone="black" size="sm" rotate={6}>{monthCn(ym)}</Sticker>}
        </div>

        {stat.climbs > 0 ? (
          <>
            <div className={s.collage}>
              <div className={s.heroStat}>
                <span className={s.heroStatKicker}>SEND RATE · 完攀率</span>
                <span className={s.heroStatNum}>{rate}</span>
                <span className={s.heroStatNote}>{stat.climbs} 条线路,收掉 {stat.sends} 条</span>
                {stat.flashes > 0 && (
                  <Sticker tone="black" size="sm" rotate={7} className={s.heroStatSticker}>
                    {stat.flashes} FLASH
                  </Sticker>
                )}
              </div>
              <div className={s.tickets}>
                <div className={`${s.ticket} ${s.ticketSessions}`}>
                  <span className={s.ticketNum}>{stat.sessions}</span>
                  <span className={s.ticketLabel}>攀岩次数</span>
                </div>
                <div className={`${s.ticket} ${s.ticketSends}`}>
                  <span className={s.ticketNum}>{stat.sends}</span>
                  <span className={s.ticketLabel}>完攀线路</span>
                </div>
                <div className={`${s.ticket} ${s.ticketHardest}`}>
                  <span className={s.ticketGrade}>
                    {hardest === null ? <span className={s.ticketNum}>—</span> : <GradeBadge grade={hardest} size="lg" />}
                  </span>
                  <span className={s.ticketLabel}>本月最高</span>
                </div>
              </div>
            </div>
            <p className={s.monthFoot}>
              <b>{stat.attempts}</b> 次尝试 · 平均每次 <b>{(stat.climbs / stat.sessions).toFixed(1)}</b> 条
            </p>
          </>
        ) : (
          <div className={s.emptyInline}>
            <HoldIcon shape="sloper" size={54} color="var(--c-neon)" />
            <div>
              <p className={s.emptyTitle}>{hasData ? '这个月还没开张' : '这个月的格子还空着'}</p>
              <p className={s.emptyText}>
                {hasData ? '上次的记录在下面,去爬一条新的。' : '去爬一条,数字会自己填上来。'}
              </p>
            </div>
          </div>
        )}
      </section>
      <TornEdge edge="bottom" color="var(--c-paper)" height={13} />

      {/* ---------- 本月战报 ---------- */}
      <Link to={`/report/${ym}`} className={s.reportBanner}>
        <div className={s.reportText}>
          <span className={s.reportKicker}>MONTHLY REPORT</span>
          <strong className={s.reportTitle}>{monthCn(ym)}战报</strong>
          <span className={s.reportSub}>{stat.climbs > 0 ? '看看这个月你在墙上干了什么' : '先爬几次,战报才有料'}</span>
        </div>
        <span className={s.reportGo} aria-hidden="true">→</span>
      </Link>

      {/* ---------- 备份提醒 ---------- */}
      {remindBackup && (
        <aside className={s.backup} aria-label="备份提醒">
          <p className={s.backupTitle}>{totalClimbs} 条线路只存在这台手机里</p>
          <p className={s.backupText}>手机清缓存或换机,记录就没了。导出一份 JSON 放进文件 App 或发给自己。</p>
          <div className={s.backupActions}>
            <Button variant="neon" size="md" shadow="black" onClick={onBackup}>现在备份</Button>
            <button type="button" className={s.backupLater} onClick={onSnooze}>7 天后再提醒</button>
          </div>
        </aside>
      )}

      {/* ---------- 最近一次 ---------- */}
      {latest ? (
        <section className={s.recentBlock}>
          <h2 className={s.secTitle}>最近一次</h2>
          <Card tape="tr" rotate={-0.8} pad="sm" onClick={() => navigate(`/session/${latest.id}`)} className={s.recentCard}>
            <div className={s.recentTop}>
              <span className={s.recentGym}>{latest.gym ?? '不知名岩馆'}</span>
              <span className={s.recentDate}>{latest.date} · {weekdayCn(latest.date)}</span>
            </div>
            <div className={s.recentNums}>
              <div className={s.recentNum}>
                <span className={s.recentVal}>{latest.climbs.length}</span>
                <span className={s.recentLabel}>条线路</span>
              </div>
              <div className={s.recentNum}>
                <span className={s.recentVal}>{latest.climbs.filter((c) => c.result !== 'project').length}</span>
                <span className={s.recentLabel}>完攀</span>
              </div>
              <div className={s.recentNum}>
                <span className={s.recentVal}>{latest.climbs.filter((c) => c.result === 'flash').length}</span>
                <span className={s.recentLabel}>FLASH</span>
              </div>
              <span className={s.recentGo} aria-hidden="true">→</span>
            </div>
          </Card>
        </section>
      ) : (
        <section className={s.emptyBlock}>
          <Card tone="paper" pad="md" tape="tl" rotate={1} className={s.emptyCard}>
            <div className={s.emptyCardTop}>
              <Sticker tone="neon" rotate={-4}>START HERE</Sticker>
              <span className={s.emptyDate}>{toDateStr()}</span>
            </div>
            <h2 className={s.emptyH}>战绩本还是空的</h2>
            <p className={s.emptyP}>
              没关系,谁的第一条线都很难看。
              先从「开始攀岩」记第一条,或者先看看演示数据长什么样。
            </p>
            <div className={s.emptyActions}>
              <Button variant="orange" size="md" shadow="black" onClick={() => setDemoAsk(true)}>先看演示数据</Button>
            </div>
            <Tape angle={-6} width={78} style={{ bottom: -12, right: 26 }} />
          </Card>
        </section>
      )}

      {/* ---------- 收尾 ---------- */}
      <footer className={s.foot}>
        <p className={s.quip}>「{quip}」</p>
        <div className={s.footRow}>
          <span className={s.footMono}>SEND IT. · 数据存在本机</span>
          <Link to="/settings" className={s.footLink}>导出 / 设置 →</Link>
        </div>
      </footer>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话,先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={onDemoConfirm}
      />
    </div>
  );
}
