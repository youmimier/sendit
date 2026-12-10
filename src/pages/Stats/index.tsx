import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import {
  totals, gradeDistribution, monthlyBuckets, progressSeries, heatmap, streaks,
} from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import { currentYM, monthCn, toDateStr, weekdayCn } from '@/lib/date';
import GradeBars from '@/features/charts/GradeBars';
import TrendChart from '@/features/charts/TrendChart';
import GrowthLine from '@/features/charts/GrowthLine';
import Heatmap from '@/features/charts/Heatmap';
import BadgeIcon from '@/features/badges/BadgeIcon';
import GradeBadge from '@/ui/GradeBadge';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sheet from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import styles from './Stats.module.css';

const pct = (r: number) => `${Math.round(r * 100)}%`;

/** ms 时间戳 → 本地 'HH:MM',同一天多场时用来区分 */
const timeOf = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function StatsPage() {
  const sessions = useStore((s) => s.sessions);
  const [months, setMonths] = useState<number>(6);
  const [selGrade, setSelGrade] = useState<number | null>(null);
  const [demoAsk, setDemoAsk] = useState(false);
  const [growthOpen, setGrowthOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  /** 点中的日期;当天多场时弹出列表让用户选 */
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const navigate = useNavigate();
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();

  const t = useMemo(() => totals(sessions), [sessions]);
  const dist = useMemo(() => gradeDistribution(sessions), [sessions]);
  const buckets = useMemo(() => monthlyBuckets(sessions, months), [sessions, months]);
  const growth = useMemo(() => progressSeries(sessions), [sessions]);
  // 对齐到周一,保证正好 12 整周(每列 = 一周);todayStr 进依赖,跨零点会自动重算
  const todayStr = toDateStr();
  const heat = useMemo(
    () => heatmap(sessions, 78 + ((new Date().getDay() + 6) % 7)),
    [sessions, todayStr],
  );
  const st = useMemo(() => streaks(sessions), [sessions]);
  const [thisMonth, lastMonth] = useMemo(() => {
    const two = monthlyBuckets(sessions, 2);
    return [two[two.length - 1], two[two.length - 2]] as const;
  }, [sessions]);

  const hasData = sessions.length > 0;
  const ym = currentYM();
  const delta = thisMonth.sessions - lastMonth.sessions;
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

      {hasData && (
        <>
          {/* 首屏:三个核心数字 + 本月对比 */}
          <section className={styles.overview} aria-label="总览">
            <div className={styles.overviewHead}>
              <span className={styles.overviewLabel}>ALL TIME / 累计</span>
              <span className={styles.overviewMeta}>
                {t.climbs} 条线路 · {t.flashes} 次 FLASH
              </span>
            </div>
            <div className={styles.nums}>
              <div className={styles.num}>
                <span className={styles.numVal}>{t.sessions}</span>
                <span className={styles.numLabel}>攀岩次数</span>
              </div>
              <div className={styles.num}>
                <span className={`${styles.numVal} ${styles.numAccent}`}>{pct(t.sendRate)}</span>
                <span className={styles.numLabel}>完攀率</span>
              </div>
              <div className={styles.num}>
                <span className={styles.gradeSlot}>
                  {t.hardestSend === null
                    ? <span className={styles.dash}>—</span>
                    : <GradeBadge grade={t.hardestSend} size="lg" />}
                </span>
                <span className={styles.numLabel}>最高完攀</span>
              </div>
            </div>
            <p className={styles.overviewFoot}>
              本月 {thisMonth.sessions} 次 · 上月 {lastMonth.sessions} 次
              {delta > 0 && <b className={styles.deltaUp}> +{delta}</b>}
              {delta < 0 && <b className={styles.deltaDown}> {delta}</b>}
            </p>
          </section>

          <Link to={`/report/${ym}`} className={styles.reportRow}>
            <span className={styles.reportMain}>
              <span className={styles.reportText}>本月战报</span>
              <span className={styles.reportSub}>{monthCn(ym)} · 7 张卡,可分享</span>
            </span>
            <span className={styles.rowArrow} aria-hidden="true">→</span>
          </Link>
        </>
      )}

      {hasData && (
        <>
      {/* 难度分布 */}
      <section className={styles.section} aria-labelledby="grade-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>GRADE DISTRIBUTION</span>
            <h2 id="grade-title" className={styles.h2}>难度分布</h2>
          </div>
        </div>
        <GradeBars
          data={dist}
          height={200}
          sendColor="var(--c-bone)"
          selectedGrade={selected?.grade ?? null}
          onSelect={(g) => setSelGrade(g)}
          onClear={() => setSelGrade(null)}
        />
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
          <span className={styles.legendItem}><i className={styles.swatchSend} />完攀</span>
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
        {/* 柱子是骨白,折线用荧光绿拉开对比(纸白和骨白太接近,线会糊在柱子里) */}
        <TrendChart data={buckets} height={190} barColor="var(--c-bone)" lineColor="var(--c-neon)" />
        <div className={styles.legend}>
          <span className={styles.legendItem}><i className={styles.swatchSend} />线路数</span>
          <span className={styles.legendItem}><i className={styles.swatchNeonRound} />完攀率</span>
        </div>
      </section>

      <button
        type="button"
        className={styles.growthToggle}
        onClick={() => setMoreOpen((v) => !v)}
        aria-expanded={moreOpen}
      >
        <span>{moreOpen ? '收起更多分析' : '更多分析 · 成长 / 出勤 / 连击'}</span>
        <span className={styles.toggleMark} aria-hidden="true">{moreOpen ? '−' : '+'}</span>
      </button>

      {moreOpen && (
        <>
      {/* 成长曲线:默认折叠 */}
      <section className={styles.section} aria-labelledby="growth-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.kicker}>PROGRESSION</span>
            <h2 id="growth-title" className={styles.h2}>成长曲线</h2>
          </div>
        </div>
        <button
          type="button"
          className={styles.growthToggle}
          onClick={() => setGrowthOpen((v) => !v)}
          aria-expanded={growthOpen}
          aria-controls="growth-panel"
        >
          <span>{growthOpen ? '收起成长曲线' : '展开看成长曲线'}</span>
          <span className={styles.toggleMark} aria-hidden="true">{growthOpen ? '−' : '+'}</span>
        </button>
        {growthOpen && (
          <div id="growth-panel" className={styles.growthPanel}>
            <GrowthLine data={growth} height={190} />
            <p className={styles.detail}>每月最高完攀难度 · 空月断线,别骗自己</p>
          </div>
        )}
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
          <BadgeIcon icon="streak" size={36} />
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
        </>
      )}
        </>
      )}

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
        <ul className={styles.dayList}>
          {daySessions.map((x) => {
            const sends = x.climbs.filter((c) => c.result !== 'project').length;
            return (
              <li key={x.id}>
                <button
                  type="button"
                  className={styles.dayItem}
                  onClick={() => { setPickedDay(null); navigate(`/session/${x.id}`); }}
                >
                  {timeOf(x.startedAt)} · {x.gym ?? '未命名岩馆'} · {x.climbs.length} 条 · 完攀 {sends}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </div>
  );
}
