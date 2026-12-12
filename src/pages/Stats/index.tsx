import { Fragment, lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import {
  totals, gradeDistribution, monthlyBuckets, progressSeries, heatmap, streaks,
} from '@/lib/stats';
import {
  computeBananaRank, BANANA_RANK_TIERS, type BananaMascotKind,
} from '@/lib/bananaRank';
import { buildGradePyramid } from '@/lib/nextGoal';
import { gradeLabel } from '@/lib/grades';
import { currentYM, monthCn, toDateStr, weekdayCn } from '@/lib/date';
import {
  LITE_SPORTS,
  computeMultiSportLiteSummary,
  formatHoursShort,
  useLiteMultiSportActivities,
} from '@/sports/summaryLite';
const GradeBars = lazy(() => import('@/features/charts/GradeBars'));
const TrendChart = lazy(() => import('@/features/charts/TrendChart'));
const GrowthLine = lazy(() => import('@/features/charts/GrowthLine'));
const Heatmap = lazy(() => import('@/features/charts/Heatmap'));
const BadgeIcon = lazy(() => import('@/features/badges/BadgeIcon'));
import {
  BabyBanana,
  ClimberBanana,
  WarriorBanana,
  BigBananaMark,
  SportMascot,
  PageHeader,
  SectionHeader,
  Card,
  EmptyState,
  Disclosure,
  SegmentedControl,
  ListRow,
  ConfirmDialog,
  Sheet,
  haptic,
  useToast,
} from '@/ui';
import styles from './Stats.module.css';

const pct = (r: number) => `${Math.round(r * 100)}%`;

const RANGE_OPTIONS = [
  { value: '6', label: '近 6 月' },
  { value: '12', label: '近 12 月' },
];

const STATS_VIEW_OPTIONS = [
  { value: 'all', label: '综合总览' },
  { value: 'climbing', label: '攀岩专项' },
];

function trainingLoadState(recent7d: number): { label: string; tone: 'good' | 'warn' | 'idle'; tip: string } {
  if (recent7d === 0) return { label: '待激活', tone: 'idle', tip: '近 7 天暂无记录，挑一项喜欢的运动热热身吧。' };
  if (recent7d <= 2) return { label: '轻度恢复', tone: 'idle', tip: '节奏轻松，适合逐步加量或穿插不同项目。' };
  if (recent7d <= 5) return { label: '最佳节奏', tone: 'good', tip: '每周 3–5 练是效率与恢复最均衡的黄金区间！' };
  return { label: '高能拉满', tone: 'warn', tip: '近 7 天训练密集，记得给肌腱和睡眠留足超量恢复时间。' };
}

function RankMascot({ kind, size = 110 }: { kind: BananaMascotKind; size?: number }) {
  if (kind === 'baby') return <BabyBanana size={size} floating />;
  if (kind === 'warrior') return <WarriorBanana size={size} floating />;
  return <ClimberBanana size={size} floating />;
}

/** ms 时间戳 → 本地 'HH:MM',同一天多场时用来区分 */
const timeOf = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function StatsPage() {
  const sessions = useStore((s) => s.sessions);
  const extraActivities = useLiteMultiSportActivities();
  const multiSummary = useMemo(
    () => computeMultiSportLiteSummary(sessions, extraActivities),
    [sessions, extraActivities],
  );
  const [statsView, setStatsView] = useState<'all' | 'climbing'>(() =>
    extraActivities.length > 0 || sessions.length === 0 ? 'all' : 'climbing',
  );
  const [months, setMonths] = useState<'6' | '12'>('6');
  const [selGrade, setSelGrade] = useState<number | null>(null);
  const [demoAsk, setDemoAsk] = useState(false);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [showTierDetail, setShowTierDetail] = useState(false);
  const navigate = useNavigate();
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();

  const t = useMemo(() => totals(sessions), [sessions]);
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);
  const pyramid = useMemo(() => buildGradePyramid(sessions), [sessions]);
  const dist = useMemo(() => gradeDistribution(sessions), [sessions]);
  const buckets = useMemo(() => monthlyBuckets(sessions, Number(months)), [sessions, months]);
  const growth = useMemo(() => progressSeries(sessions), [sessions]);
  // 对齐到周一，保证正好 12 整周（每列 = 一周）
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
  const hasAnyData = hasData || multiSummary.extraCount > 0;
  const loadState = trainingLoadState(multiSummary.recent7dCount);
  const ym = currentYM();
  const delta = (thisMonth?.sessions ?? 0) - (lastMonth?.sessions ?? 0);
  const flashRate = t.climbs > 0 ? t.flashes / t.climbs : 0;
  const progressPct = Math.round(rank.progress * 100);

  const daySessions = useMemo(
    () => (pickedDay ? sessions.filter((x) => x.date === pickedDay) : []),
    [sessions, pickedDay],
  );

  /** 点热力日历任意有记录的一天 → 弹出精致苹果白抽屉列当天场次 */
  const onPickDay = (date: string) => {
    const list = sessions.filter((x) => x.date === date);
    if (list.length > 0) setPickedDay(date);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="SEND IT. · STATS"
        title="数据"
        subtitle="攀岩与 5 项耐力/力量训练，每一次汗水都在升级。"
      />

      {hasAnyData && (
        <SegmentedControl
          label="数据视图切换"
          options={STATS_VIEW_OPTIONS}
          value={statsView}
          onChange={(v) => {
            haptic('light');
            setStatsView(v as 'all' | 'climbing');
          }}
        />
      )}

      {!hasAnyData && (
        <EmptyState
          title="账本还是空的"
          description="先去记一场攀岩或其他运动，或者载入演示数据解锁你的成长等级。"
          actionLabel="去记录"
          actionTo="/log"
          secondaryLabel="载入演示数据"
          onSecondary={() => setDemoAsk(true)}
        />
      )}

      {/* ==================== 视图 1：综合全运动总览 ==================== */}
      {hasAnyData && statsView === 'all' && (
        <div className={styles.allSportStack}>
          <section className={styles.multiOverview} aria-label="全运动综合概览">
            <div className={styles.multiHead}>
              <div>
                <span className={styles.multiKicker}>ALL-SPORT ENERGY</span>
                <h2 className={styles.multiTitle}>全 6 项运动能量总览</h2>
              </div>
              <Link to="/sports?tab=insights" className={styles.multiLink} onClick={() => haptic('light')}>
                AI 深度报告 ›
              </Link>
            </div>

            <div className={styles.multiKpis}>
              <div className={styles.multiTile}>
                <strong>{multiSummary.totalCount}</strong>
                <span>总运动次</span>
              </div>
              <div className={styles.multiTile}>
                <strong>{formatHoursShort(multiSummary.totalDurationSec)}</strong>
                <span>累计时长</span>
              </div>
              <div className={styles.multiTile}>
                <strong>{multiSummary.totalCalories}</strong>
                <span>消耗 kcal</span>
              </div>
              <div className={styles.multiTile}>
                <strong>{multiSummary.activeDays}</strong>
                <span>活跃天数</span>
              </div>
            </div>

            <div className={styles.multiBar} role="img" aria-label="各运动次数占比">
              {LITE_SPORTS.map((sp) => {
                const cnt = multiSummary.perSportCounts[sp.id];
                return cnt > 0 ? (
                  <span
                    key={sp.id}
                    className={styles.multiSeg}
                    style={{ flexGrow: cnt, background: sp.accent }}
                  />
                ) : null;
              })}
            </div>

            <div className={styles.sportCountGrid}>
              {LITE_SPORTS.map((sp) => {
                const cnt = multiSummary.perSportCounts[sp.id];
                return (
                  <Link
                    key={sp.id}
                    to={sp.id === 'climbing' ? '/history' : `/sports?focus=${sp.id}`}
                    className={styles.sportCountCard}
                    data-active={cnt > 0 ? 'true' : 'false'}
                    onClick={() => haptic('light')}
                  >
                    <SportMascot sport={sp.id} size={28} />
                    <span className={styles.sportCountName}>{sp.name}</span>
                    <strong className={styles.sportCountVal}>{cnt} 次</strong>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* 近 7 天训练负荷与恢复仪表卡 */}
          <section className={styles.loadCard} aria-label="近 7 天训练负荷与恢复">
            <div className={styles.loadHead}>
              <div>
                <span className={styles.multiKicker}>7-DAY LOAD &amp; RECOVERY</span>
                <h2 className={styles.multiTitle}>近 7 天训练负荷</h2>
              </div>
              <span className={styles.loadPill} data-tone={loadState.tone}>
                {loadState.label} · {multiSummary.recent7dCount} 练
              </span>
            </div>

            <div className={styles.loadBars} role="img" aria-label="近 7 天每日运动次数">
              {multiSummary.weeklyDays.map((d) => {
                const h = d.count > 0 ? Math.min(100, 32 + d.count * 26) : 12;
                return (
                  <div key={d.date} className={styles.loadCol}>
                    <div className={styles.loadTrack}>
                      <div
                        className={styles.loadFill}
                        data-has={d.count > 0 ? 'true' : 'false'}
                        data-today={d.isToday ? 'true' : 'false'}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                    <span className={styles.loadDay} data-today={d.isToday ? 'true' : 'false'}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className={styles.loadTip}>{loadState.tip}</p>
          </section>

          {/* 快捷战报入口 */}
          <div className={styles.quickReports}>
            <Link to={`/report/${ym}`} className={styles.quickReportBtn} onClick={() => haptic('light')}>
              <span className={styles.multiKicker}>MONTHLY</span>
              <strong>MiGo 月度战报</strong>
              <span>{monthCn(ym)}高光海报 →</span>
            </Link>
            <Link to={`/year/${ym.slice(0, 4)}`} className={`${styles.quickReportBtn} ${styles.quickReportDark}`} onClick={() => haptic('light')}>
              <span className={styles.multiKickerDark}>WRAPPED</span>
              <strong>{ym.slice(0, 4)} 年度报告</strong>
              <span>全年成长回顾 →</span>
            </Link>
          </div>
        </div>
      )}

      {/* ==================== 视图 2：攀岩专项深度统计 ==================== */}
      {hasAnyData && statsView === 'climbing' && !hasData && (
        <EmptyState
          title="还没有攀岩专项数据"
          description="切回「综合总览」可查看你的多运动汇总；记下第一条抱石线路即可解锁 V 级金字塔与攀岩等级。"
          actionLabel="开始第一次攀岩"
          actionTo="/log"
        />
      )}

      {hasData && statsView === 'climbing' && (
        <Suspense fallback={<div className="si-route-loading">加载图表…</div>}>
          {/* 顶部「香蕉成长等级」主英雄卡 */}
          <section className={styles.overview} aria-label="岩猴成长等级与核心数据">
            <Card variant="banana" pad="lg" className={styles.heroCard}>
              <div className={styles.heroGlow} aria-hidden="true" />

              <div className={styles.rankTop}>
                <div className={styles.mascotStage} aria-hidden="true">
                  <RankMascot kind={rank.tier.mascot} size={110} />
                </div>

                <div className={styles.rankCopy}>
                  <div className={styles.rankKickerRow}>
                    <span className={styles.levelBadge}>LV.{rank.tier.level}</span>
                    <span className={styles.rankEn}>{rank.tier.enTitle}</span>
                  </div>
                  <h2 className={styles.rankTitle}>
                    Lv.{rank.tier.level} {rank.tier.title}
                  </h2>
                  <p className={styles.rankTagline}>{rank.tier.tagline}</p>
                  {delta !== 0 && (
                    <span className={`${styles.deltaBadge} ${delta > 0 ? styles.deltaUp : styles.deltaDown}`}>
                      本月 {thisMonth.sessions} 场 · {delta > 0 ? `+${delta}` : delta}
                    </span>
                  )}
                </div>
              </div>

              {/* 香蕉金进阶进度条 + 真实差额提示 + 5 阶成长路径胶囊条 */}
              <div className={styles.progressPanel}>
                <div className={styles.progressHead}>
                  <span className={styles.progressLabel}>
                    {rank.nextTier ? `下一阶 · ${rank.nextTier.title}` : '已登顶终极称号'}
                  </span>
                  <span className={styles.progressPct}>
                    {rank.nextTier ? `${progressPct}%` : 'MAX'}
                  </span>
                </div>

                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="岩猴成长等级进阶进度"
                >
                  <i className={styles.progressFill} style={{ width: `${progressPct}%` }} />
                </div>

                <p className={styles.nextHint}>{rank.nextHint}</p>

                {/* 5 阶成长路径胶囊条 */}
                <div className={styles.tierStrip} aria-label="岩猴成长 5 阶路径">
                  {BANANA_RANK_TIERS.map((item, idx) => {
                    const isCurrent = item.id === rank.tier.id;
                    const isReached = item.level < rank.tier.level;
                    return (
                      <Fragment key={item.id}>
                        <span
                          className={`${styles.tierPill} ${
                            isCurrent
                              ? styles.tierPillCurrent
                              : isReached
                                ? styles.tierPillDone
                                : styles.tierPillLocked
                          }`}
                          aria-current={isCurrent ? 'step' : undefined}
                        >
                          {isReached && <span className={styles.tierCheck} aria-hidden="true">✓</span>}
                          <span>{item.title}</span>
                        </span>
                        {idx < BANANA_RANK_TIERS.length - 1 && (
                          <span className={styles.tierArrow} aria-hidden="true">→</span>
                        )}
                      </Fragment>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className={styles.tierToggle}
                  aria-expanded={showTierDetail}
                  onClick={() => {
                    haptic('light');
                    setShowTierDetail((v) => !v);
                  }}
                >
                  <span>{showTierDetail ? '收起 5 阶升级门槛' : '查看 5 阶升级门槛'}</span>
                  <svg
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    fill="none"
                    className={showTierDetail ? styles.chevOpen : styles.chev}
                    aria-hidden="true"
                  >
                    <path
                      d="M4 6l4 4 4-4"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {showTierDetail && (
                  <ol className={styles.tierList}>
                    {BANANA_RANK_TIERS.map((item) => {
                      const isCurrent = item.id === rank.tier.id;
                      const isReached = item.level <= rank.tier.level;
                      const req =
                        item.level === 1
                          ? '开启首次记录即可点亮'
                          : `最高 V${item.minGrade} · 完攀 ${item.minSends} 条 · 累计 ${item.minSessions} 场`;
                      return (
                        <li
                          key={item.id}
                          className={`${styles.tierRow} ${isCurrent ? styles.tierRowCurrent : ''}`}
                        >
                          <span className={styles.tierRowLv}>Lv.{item.level}</span>
                          <span className={styles.tierRowMain}>
                            <strong>{item.title}</strong>
                            <small>{req}</small>
                          </span>
                          <span className={styles.tierRowState}>
                            {isCurrent ? '当前' : isReached ? '已达成' : '待解锁'}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>

              {/* 底部一行 4 个 tabular-nums 核心数据 */}
              <div className={styles.heroMetrics} aria-label="核心战绩指标">
                <div className={styles.metricCell}>
                  <span className={styles.metricVal}>
                    {t.sessions}
                    <small>次</small>
                  </span>
                  <span className={styles.metricLabel}>总次数</span>
                </div>
                <div className={styles.metricCell}>
                  <span className={styles.metricVal}>
                    {t.hardestSend === null ? '—' : gradeLabel(t.hardestSend)}
                  </span>
                  <span className={styles.metricLabel}>最高完攀</span>
                </div>
                <div className={styles.metricCell}>
                  <span className={styles.metricVal}>{pct(t.sendRate)}</span>
                  <span className={styles.metricLabel}>完攀率</span>
                </div>
                <div className={styles.metricCell}>
                  <span className={styles.metricVal}>{pct(flashRate)}</span>
                  <span className={styles.metricLabel}>FLASH 率</span>
                </div>
              </div>
            </Card>

            {/* 「AI 成长分析」与「香蕉攀岩月报」双入口卡 */}
            <div className={styles.entryGrid} aria-label="深度分析与月报入口">
              <Link
                to="/insights"
                className={`${styles.entryCard} ${styles.entryInsights}`}
                onClick={() => haptic('light')}
              >
                <div className={styles.entryHead}>
                  <span className={`${styles.entryIcon} ${styles.entryIconAi}`} aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                      <path
                        d="M12 3l2.2 5.4L20 10.6l-5.8 2.2L12 18.2l-2.2-5.4L4 10.6l5.8-2.2L12 3z"
                        fill="currentColor"
                      />
                      <circle cx="18.5" cy="5.5" r="1.5" fill="currentColor" opacity="0.6" />
                    </svg>
                  </span>
                  <span className={styles.entryArrow} aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                      <path
                        d="M7.5 4.5L13 10l-5.5 5.5"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </div>
                <span className={styles.entryKicker}>AI INSIGHTS</span>
                <span className={styles.entryTitle}>AI 成长分析</span>
                <span className={styles.entrySub}>表现评分 · 岩馆体感</span>
              </Link>

              <Link
                to={`/report/${ym}`}
                className={`${styles.entryCard} ${styles.entryReport}`}
                onClick={() => haptic('light')}
              >
                <div className={styles.entryHead}>
                  <span className={`${styles.entryIcon} ${styles.entryIconReport}`} aria-hidden="true">
                    <BigBananaMark size={24} />
                  </span>
                  <span className={styles.entryArrowDark} aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                      <path
                        d="M7.5 4.5L13 10l-5.5 5.5"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </div>
                <span className={styles.entryKicker}>MONTHLY REPORT</span>
                <span className={styles.entryTitle}>MiGo 月度战报</span>
                <span className={styles.entrySub}>{monthCn(ym)}高光海报 · 分享</span>
              </Link>
            </div>

            <Link
              to={`/year/${ym.slice(0, 4)}`}
              className={styles.yearBanner}
              onClick={() => haptic('light')}
            >
              <span className={styles.yearBadge}>{ym.slice(0, 4)} WRAPPED</span>
              <span className={styles.yearBody}>
                <span className={styles.yearTitle}>{ym.slice(0, 4)} MiGo 年度报告</span>
                <span className={styles.yearSub}>全年破级时间线 · 主场岩馆 · 1080×1920 战报海报</span>
              </span>
              <span className={styles.yearArrow} aria-hidden="true">›</span>
            </Link>
          </section>

          {/* 难度分布：苹果健康风格圆顶竖柱 */}
          <section className={styles.section} aria-labelledby="grade-title">
            <SectionHeader title={<span id="grade-title">难度分布</span>} meta={`${t.climbs} 条`} />
            <Card variant="raised" pad="md" className={styles.chartCard}>
              <GradeBars
                data={dist}
                height={204}
                sendColor="var(--send)"
                flashColor="var(--flash)"
                selectedGrade={selGrade}
                onSelect={(g) => setSelGrade(g)}
                onClear={() => setSelGrade(null)}
              />
              <div className={styles.legend}>
                <span className={styles.legendItem}><i className={styles.swatchSend} />完攀</span>
                <span className={styles.legendItem}><i className={styles.swatchFlash} />FLASH</span>
                <span className={styles.legendItem}><i className={styles.swatchProject} />未完</span>
              </div>
            </Card>
          </section>

          {/* V6 难度金字塔：一眼看清破下一级还差几条底座 */}
          {pyramid.tiers.length > 0 && (
            <section className={styles.section} aria-labelledby="pyramid-title">
              <SectionHeader
                title={<span id="pyramid-title">难度金字塔</span>}
                meta={pyramid.targetGrade !== null ? `目标 ${gradeLabel(pyramid.targetGrade)}` : undefined}
              />
              <Card variant="raised" pad="md" className={styles.pyramidCard}>
                <div className={styles.pyramidRows}>
                  {pyramid.tiers.map((tier, idx) => {
                    const isPeakTarget = idx === 0 && pyramid.peakGrade !== null && tier.grade > pyramid.peakGrade;
                    const maxW = Math.min(100, 38 + idx * 20);
                    return (
                      <div key={tier.grade} className={styles.pyrRow}>
                        <span className={`${styles.pyrGrade} ${isPeakTarget ? styles.pyrGradeTarget : ''}`}>
                          {gradeLabel(tier.grade)}
                        </span>
                        <div className={styles.pyrTrackWrap}>
                          <div className={styles.pyrTrack} style={{ width: `${maxW}%` }}>
                            <div
                              className={`${styles.pyrFill} ${tier.done ? styles.pyrFillDone : ''}`}
                              style={{ width: `${Math.round(tier.ratio * 100)}%` }}
                            />
                          </div>
                        </div>
                        <span className={styles.pyrCount}>
                          {tier.sends}/{tier.target}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className={styles.pyrSummary}>{pyramid.summary}</p>
              </Card>
            </section>
          )}

          {/* 阳光香蕉热力日历 */}
          <section className={styles.section} aria-labelledby="heat-title">
            <SectionHeader
              title={<span id="heat-title">出勤热力日历</span>}
              meta={`近 12 周 · 连击 ${st.currentWeeks} 周`}
            />
            <Card variant="raised" pad="md" className={styles.chartCard}>
              <Heatmap cells={heat} onPickDay={onPickDay} interactive />
              <div className={styles.streak} aria-label="周连击">
                <span className={styles.streakIcon} aria-hidden="true">
                  <BadgeIcon icon="streak" size={24} />
                </span>
                <div className={styles.streakMain}>
                  <span className={styles.streakNum}>{st.currentWeeks}</span>
                  <span className={styles.streakUnit}>周连击</span>
                </div>
                <div className={styles.streakMeta}>
                  <span>最佳 {st.bestWeeks} 周</span>
                  <span>{st.currentWeeks > 0 ? '保持手感，继续上墙' : '轻点亮色方格看当天记录'}</span>
                </div>
              </div>
            </Card>
          </section>

          {/* 月度趋势 */}
          <section className={styles.section} aria-labelledby="trend-title">
            <SectionHeader
              title={<span id="trend-title">月度趋势</span>}
              meta={months === '6' ? '近半年' : '近一年'}
            />
            <Card variant="raised" pad="md" className={styles.chartCard}>
              <SegmentedControl
                options={RANGE_OPTIONS}
                value={months}
                onChange={(v) => setMonths(v as '6' | '12')}
                label="月度趋势时间范围"
                className={styles.rangeSeg}
              />
              <TrendChart
                data={buckets}
                height={190}
                lineColor="var(--send)"
              />
              <div className={styles.legend}>
                <span className={styles.legendItem}><i className={styles.swatchBanana} />线路数</span>
                <span className={styles.legendItem}><i className={styles.swatchRate} />完攀率</span>
              </div>
            </Card>
          </section>

          {/* 折叠深层数据：长期成长曲线 */}
          <div className={styles.disclosures}>
            <Disclosure
              title="长期成长曲线"
              summary={t.hardestSend !== null ? `最高 ${gradeLabel(t.hardestSend)}` : '暂无完攀'}
            >
              <div className={styles.discStack}>
                <GrowthLine data={growth} height={186} />
                <p className={styles.discHint}>每月最高完攀难度 · 空月断线，真实记录进阶轨迹</p>
              </div>
            </Disclosure>
          </div>
        </Suspense>
      )}

      <p className={styles.footnote}>数据仅存在本机设备 · 未上传至任何服务器</p>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份 16 周的示例战绩替换掉当前记录。想留着的话，先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={() => {
          setDemoAsk(false);
          loadDemo();
          toast('演示数据已载入 · 解锁岩猴成长等级', { tone: 'orange' });
        }}
      />

      <Sheet
        open={pickedDay !== null && daySessions.length > 0}
        onClose={() => setPickedDay(null)}
        surface="paper"
        className={styles.appleSheet}
        title={pickedDay ? `${pickedDay} · ${weekdayCn(pickedDay)}` : ''}
        subtitle={`当天共 ${daySessions.length} 场攀岩 · 点击查看详情`}
      >
        <div className={styles.dayList}>
          {daySessions.map((x) => {
            const sends = x.climbs.filter((c) => c.result !== 'project').length;
            const flashes = x.climbs.filter((c) => c.result === 'flash').length;
            const best = x.climbs
              .filter((c) => c.result !== 'project')
              .reduce((m, c) => Math.max(m, c.grade), -1);
            return (
              <ListRow
                key={x.id}
                title={`${timeOf(x.startedAt)} · ${x.gym ?? '未命名岩馆'}`}
                subtitle={`${x.climbs.length} 条线路 · 完攀 ${sends}${flashes > 0 ? ` · FLASH ${flashes}` : ''}`}
                trailing={best >= 0 ? <span className={styles.dayBest}>{gradeLabel(best)}</span> : undefined}
                chevron
                onClick={() => {
                  haptic('light');
                  setPickedDay(null);
                  navigate(`/session/${x.id}`);
                }}
              />
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
