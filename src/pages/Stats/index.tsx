import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import {
  totals, gradeDistribution, monthlyBuckets, progressSeries, heatmap, streaks,
} from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import { currentYM, monthCn, weekdayCn } from '@/lib/date';
import GradeBars from '@/features/charts/GradeBars';
import TrendChart from '@/features/charts/TrendChart';
import GrowthLine from '@/features/charts/GrowthLine';
import Heatmap from '@/features/charts/Heatmap';
import BadgeIcon from '@/features/badges/BadgeIcon';
import PageHeader from '@/ui/PageHeader';
import SectionHeader from '@/ui/SectionHeader';
import Card from '@/ui/Card';
import EmptyState from '@/ui/EmptyState';
import Disclosure from '@/ui/Disclosure';
import SegmentedControl from '@/ui/SegmentedControl';
import ListRow from '@/ui/ListRow';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sheet from '@/ui/Sheet';
import { BigBananaMark, BigBananaSpark } from '@/ui/BananaArt';
import { haptic } from '@/ui/haptic';
import { useToast } from '@/ui/Toast';
import styles from './Stats.module.css';

const pct = (r: number) => `${Math.round(r * 100)}%`;

const RANGE_OPTIONS = [
  { value: '6', label: '近 6 月' },
  { value: '12', label: '近 12 月' },
];

export default function StatsPage() {
  const sessions = useStore((s) => s.sessions);
  const [months, setMonths] = useState<'6' | '12'>('6');
  const [selGrade, setSelGrade] = useState<number | null>(null);
  const [demoAsk, setDemoAsk] = useState(false);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const navigate = useNavigate();
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();

  const t = useMemo(() => totals(sessions), [sessions]);
  const dist = useMemo(() => gradeDistribution(sessions), [sessions]);
  const buckets = useMemo(() => monthlyBuckets(sessions, Number(months)), [sessions, months]);
  const growth = useMemo(() => progressSeries(sessions), [sessions]);
  // 对齐到周一，保证正好 12 整周（每列 = 一周）
  const heat = useMemo(() => heatmap(sessions, 78 + ((new Date().getDay() + 6) % 7)), [sessions]);
  const st = useMemo(() => streaks(sessions), [sessions]);
  const [thisMonth, lastMonth] = useMemo(() => {
    const two = monthlyBuckets(sessions, 2);
    return [two[two.length - 1], two[two.length - 2]] as const;
  }, [sessions]);

  const hasData = sessions.length > 0;
  const ym = currentYM();
  const delta = thisMonth.sessions - lastMonth.sessions;
  const flashRate = t.climbs > 0 ? t.flashes / t.climbs : 0;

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
        kicker="SEND IT. / STATS"
        title="数据"
        subtitle="岩壁不说谎，每一条线都留着印记。"
      />

      {!hasData && (
        <EmptyState
          title="账本还是空的"
          description="先去爬一条线，或者载入演示数据看看大香蕉数据面板。"
          actionLabel="去记录"
          actionTo="/log"
          secondaryLabel="载入演示数据"
          onSecondary={() => setDemoAsk(true)}
        />
      )}

      {hasData && (
        <>
          {/* 顶部大香蕉金总览英雄卡 */}
          <section className={styles.overview} aria-label="核心数据">
            <Card variant="banana" pad="lg" className={styles.heroCard}>
              <div className={styles.heroSculpture} aria-hidden="true">
                <div className={styles.heroGlow} />
                <BigBananaMark size={136} subtle className={styles.heroBanana} />
              </div>

              <div className={styles.heroTop}>
                <span className={styles.heroPill}>
                  <BigBananaSpark size={13} />
                  <span>总览战绩</span>
                </span>
                <span className={styles.heroSendRate}>完攀率 {pct(t.sendRate)}</span>
              </div>

              <div className={styles.heroGrid}>
                <div className={styles.heroStat}>
                  <span className={styles.heroVal}>
                    {t.sessions}
                    <small>次</small>
                  </span>
                  <span className={styles.heroLabel}>总攀岩次数</span>
                </div>
                <div className={styles.heroStat}>
                  <span className={styles.heroVal}>
                    {t.hardestSend === null ? '—' : gradeLabel(t.hardestSend)}
                  </span>
                  <span className={styles.heroLabel}>最高完攀</span>
                </div>
                <div className={styles.heroStat}>
                  <span className={styles.heroVal}>
                    {t.climbs}
                    <small>条</small>
                  </span>
                  <span className={styles.heroLabel}>总线路</span>
                </div>
                <div className={styles.heroStat}>
                  <span className={styles.heroVal}>{pct(flashRate)}</span>
                  <span className={styles.heroLabel}>FLASH 率 · {t.flashes} 条</span>
                </div>
              </div>

              <div className={styles.heroFooter}>
                <span>本月 {thisMonth.sessions} 次 · 上月 {lastMonth.sessions} 次</span>
                {delta !== 0 && (
                  <span className={`${styles.deltaBadge} ${delta > 0 ? styles.deltaUp : styles.deltaDown}`}>
                    {delta > 0 ? `+${delta} 次` : `${delta} 次`}
                  </span>
                )}
              </div>
            </Card>

            {/* 迷你大香蕉金封套：月度战报入口卡 */}
            <Link
              to={`/report/${ym}`}
              className={styles.reportLink}
              onClick={() => haptic('light')}
            >
              <div className={styles.envelopeCard}>
                <span className={styles.envelopeFlap} aria-hidden="true" />
                <span className={styles.envelopeSeal} aria-hidden="true">
                  <BigBananaMark size={30} />
                </span>
                <div className={styles.reportMain}>
                  <span className={styles.reportKicker}>MONTHLY REPORT</span>
                  <span className={styles.reportTitle}>{monthCn(ym)} 战报已备好</span>
                  <span className={styles.reportSub}>7 张高光海报卡 · 一键分享</span>
                </div>
                <span className={styles.reportArrow} aria-hidden="true">
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                    <path
                      d="M7.5 4.5L13 10l-5.5 5.5"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </div>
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
        </>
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
          toast('演示数据已载入 · 随便逛', { tone: 'orange' });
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
              .reduce<number | null>((m, c) => (m === null || c.grade > m ? c.grade : m), null);
            return (
              <ListRow
                key={x.id}
                title={x.gym ?? '未命名岩馆'}
                subtitle={`${x.climbs.length} 条线路 · 完攀 ${sends}${flashes > 0 ? ` · FLASH ${flashes}` : ''}`}
                trailing={best !== null ? <span className={styles.dayBest}>{gradeLabel(best)}</span> : undefined}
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
