import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import {
  totals, gradeDistribution, monthlyBuckets, progressSeries, heatmap, streaks,
} from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import GradeBars from '@/features/charts/GradeBars';
import TrendChart from '@/features/charts/TrendChart';
import GrowthLine from '@/features/charts/GrowthLine';
import Heatmap from '@/features/charts/Heatmap';
import BadgeIcon from '@/features/badges/BadgeIcon';
import SubNav from '@/ui/SubNav';
import { evaluate } from '@/lib/achievements';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sheet from '@/ui/Sheet';
import { weekdayCn } from '@/lib/date';
import { useToast } from '@/ui/Toast';
import styles from './Stats.module.css';

const pct = (r: number) => `${Math.round(r * 100)}%`;

export default function StatsPage() {
  const sessions = useStore((s) => s.sessions);
  const [months, setMonths] = useState<number>(6);
  const [selGrade, setSelGrade] = useState<number | null>(null);
  const [demoAsk, setDemoAsk] = useState(false);
  /** 点中的日期;当天多场时弹出列表让用户选 */
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const navigate = useNavigate();
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();

  const t = useMemo(() => totals(sessions), [sessions]);
  const dist = useMemo(() => gradeDistribution(sessions), [sessions]);
  const buckets = useMemo(() => monthlyBuckets(sessions, months), [sessions, months]);
  const growth = useMemo(() => progressSeries(sessions), [sessions]);
  // 对齐到周一,保证正好 12 整周(每列 = 一周)
  const heat = useMemo(() => heatmap(sessions, 78 + ((new Date().getDay() + 6) % 7)), [sessions]);
  const st = useMemo(() => streaks(sessions), [sessions]);

  const hasData = sessions.length > 0;
  const badgeStates = useMemo(() => evaluate(sessions), [sessions]);
  const badgeHint = `${badgeStates.filter((b) => b.unlocked).length}/${badgeStates.length}`;
  const daySessions = useMemo(
    () => (pickedDay ? sessions.filter((x) => x.date === pickedDay) : []),
    [sessions, pickedDay],
  );
  /** 点日历:当天只有一场 → 直接进详情;多场 → 弹选择列表 */
  const onPickDay = (date: string) => {
    const list = sessions.filter((x) => x.date === date);
    if (list.length === 1) navigate(`/session/${list[0].id}`);
    else if (list.length > 1) setPickedDay(date);
  };
  const selected = selGrade === null ? null : dist.find((d) => d.grade === selGrade) ?? null;

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <span className={styles.heroKicker}>SEND IT. / STATS</span>
        <h1 className={styles.title}>数据</h1>
        <p className={styles.sub}>岩壁不说谎。你练了多少,它都记着。</p>
        <SubNav
          label="数据页入口"
          items={[
            { to: '/insights', label: '分析报告' },
            { to: '/badges', label: '徽章', hint: badgeHint },
          ]}
        />
      </header>

      {!hasData && (
        <div className={styles.empty}>
          <span className={styles.emptyTitle}>账本还是空的</span>
          <p className={styles.emptyText}>先去爬一条线;或者载入演示数据,看看这块页面长什么样。</p>
          <div className={styles.emptyActions}>
            <Link to="/log" className={styles.btnPrimary}>去记录</Link>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => setDemoAsk(true)}
            >
              载入演示数据
            </button>
          </div>
        </div>
      )}

      {/* 数字墙 */}
      <section className={styles.wall} aria-label="总览">
        <div className={`${styles.stat} ${styles.statWide} ${styles.statNeon}`}>
          <span className={styles.statLabel}>SESSIONS / 攀岩次数</span>
          <span className={styles.statValue}>{t.sessions}</span>
          <span className={styles.statNote}>每次进馆都算数</span>
        </div>
        <div className={`${styles.stat} ${styles.statBlue}`}>
          <span className={styles.statLabel}>CLIMBS / 总线路</span>
          <span className={styles.statValue}>{t.climbs}</span>
          <span className={styles.statNote}>没上去的也算</span>
        </div>
        <div className={`${styles.stat} ${styles.statOrange}`}>
          <span className={styles.statLabel}>SEND RATE / 完攀率</span>
          <span className={styles.statValue}>{pct(t.sendRate)}</span>
          <span className={styles.statNote}>send + flash</span>
        </div>
        <div className={`${styles.stat} ${styles.statPaper}`}>
          <span className={styles.statLabel}>FLASH RATE</span>
          <span className={styles.statValue}>{pct(t.flashRate)}</span>
          <span className={styles.statNote}>第一条就上去</span>
        </div>
        <div className={`${styles.stat} ${styles.statDark}`}>
          <span className={styles.statLabel}>HARDEST / 最高完攀</span>
          <span className={styles.statValue}>
            {t.hardestSend === null ? 'N/A' : gradeLabel(t.hardestSend)}
          </span>
          <span className={styles.statSub}>
            {t.hardestFlash !== null ? `FLASH 最高 ${gradeLabel(t.hardestFlash)}` : '还没 FLASH 过'}
          </span>
          <span className={styles.statNote}>只算完攀,project 不算</span>
        </div>
      </section>

      {/* 难度分布 */}
      <section className={`${styles.section} ${styles.paper}`} aria-labelledby="grade-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>GRADE DISTRIBUTION</span>
            <h2 id="grade-title" className={styles.h2}>难度分布</h2>
          </div>
        </div>
        <div className={styles.panel}>
          <GradeBars
            data={dist}
            height={215}
            selectedGrade={selGrade}
            onSelect={(g) => setSelGrade(g)}
            onClear={() => setSelGrade(null)}
          />
        </div>
        <p className={`${styles.detail} ${styles.detailRow}`} aria-live="polite">
          {selected ? (
            <>
              <b className={styles.detailGrade}>{gradeLabel(selected.grade)}</b>
              <span className={styles.detailItem}><i>总计</i><em>{selected.total}</em></span>
              <span className={styles.detailItem}><i>完攀</i><em>{selected.sends}</em></span>
              <span className={styles.detailItem}><i>FLASH</i><em>{selected.flashes}</em></span>
              <span className={styles.detailItem}><i>未完</i><em>{selected.total - selected.sends}</em></span>
            </>
          ) : (
            <span className={styles.detailHint}>点或横向滑过柱子,看这一级的细节</span>
          )}
        </p>
        <div className={styles.legend}>
          <span className={styles.legendItem}><i className={styles.swatchNeon} />完攀</span>
          <span className={styles.legendItem}><i className={styles.swatchOrange} />FLASH</span>
          <span className={styles.legendItem}><i className={styles.swatchGhost} />未完成</span>
        </div>
      </section>

      {/* 月度趋势 */}
      <section className={styles.section} aria-labelledby="trend-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>MONTHLY TREND</span>
            <h2 id="trend-title" className={styles.h2}>月度趋势</h2>
          </div>
          <div className={styles.chips} role="group" aria-label="时间范围">
            {[6, 12].map((m) => (
              <button
                key={m}
                type="button"
                className={`${styles.chip} ${months === m ? styles.chipActive : ''}`}
                aria-pressed={months === m}
                onClick={() => setMonths(m)}
              >
                {m} 月
              </button>
            ))}
          </div>
        </div>
        <TrendChart data={buckets} height={200} />
        <div className={styles.legend}>
          <span className={styles.legendItem}><i className={styles.swatchNeon} />线路数</span>
          <span className={styles.legendItem}><i className={styles.swatchPaperRound} />完攀率</span>
        </div>
      </section>

      {/* 成长曲线 */}
      <section className={`${styles.section} ${styles.paper}`} aria-labelledby="growth-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>PROGRESSION</span>
            <h2 id="growth-title" className={styles.h2}>成长曲线</h2>
          </div>
        </div>
        <div className={styles.panel}>
          <GrowthLine data={growth} height={190} />
        </div>
        <p className={styles.detail}>每月最高完攀难度 · 空月断线,别骗自己</p>
      </section>

      {/* 热力日历 */}
      <section className={styles.section} aria-labelledby="heat-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>CONSISTENCY</span>
            <h2 id="heat-title" className={styles.h2}>出勤热力</h2>
          </div>
          <span className={styles.sectionMeta}>近 12 周</span>
        </div>
        <Heatmap cells={heat} onPickDay={onPickDay} />
        <p className={styles.detail}>点亮着的岩点,看那天爬了什么</p>
      </section>

      {/* 连击 */}
      <section className={styles.streak} aria-label="连击">
        <span className={styles.streakIcon}>
          <BadgeIcon icon="streak" size={44} />
        </span>
        <div className={styles.streakMain}>
          <span className={styles.streakNum}>{st.currentWeeks}</span>
          <span className={styles.streakUnit}>周连击</span>
        </div>
        <div className={styles.streakMeta}>
          <span>最佳 {st.bestWeeks} 周</span>
          <span>{st.currentWeeks > 0 ? '别断,手感会跑' : '这周还没去?岩壁在等你'}</span>
        </div>
      </section>

      <p className={styles.footnote}>数据都存在这台设备上 · 没有上传过任何地方</p>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话,先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={() => {
          setDemoAsk(false);
          loadDemo();
          toast('演示数据已载入 · 随便逛', { tone: 'orange' });
        }}
      />

      <Sheet
        open={pickedDay !== null && daySessions.length > 1}
        onClose={() => setPickedDay(null)}
        title={pickedDay ? `${pickedDay} · ${weekdayCn(pickedDay)}` : ''}
        subtitle={`这天去了 ${daySessions.length} 次,看哪一次?`}
      >
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {daySessions.map((x) => {
            const sends = x.climbs.filter((c) => c.result !== 'project').length;
            return (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => { setPickedDay(null); navigate(`/session/${x.id}`); }}
                  style={{
                    width: '100%', minHeight: 56, padding: '10px 14px', textAlign: 'left',
                    border: '3px solid var(--c-black)', background: 'var(--c-white)', color: 'var(--c-black)',
                    boxShadow: 'var(--shadow-hard-sm)', fontFamily: 'var(--f-body)', fontWeight: 700,
                  }}
                >
                  {x.gym ?? '未命名岩馆'} · {x.climbs.length} 条 · 完攀 {sends}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </div>
  );
}
