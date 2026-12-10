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
import PageHeader from '@/ui/PageHeader';
import SectionHeader from '@/ui/SectionHeader';
import Card from '@/ui/Card';
import StatTile from '@/ui/StatTile';
import EmptyState from '@/ui/EmptyState';
import Disclosure from '@/ui/Disclosure';
import Chip from '@/ui/Chip';
import ListRow from '@/ui/ListRow';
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
  const [heatOpen, setHeatOpen] = useState(false);
  /** 点中的日期；当天多场时弹出列表让用户选 */
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const navigate = useNavigate();
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();

  const t = useMemo(() => totals(sessions), [sessions]);
  const dist = useMemo(() => gradeDistribution(sessions), [sessions]);
  const buckets = useMemo(() => monthlyBuckets(sessions, months), [sessions, months]);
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
  const ym = currentYM();
  const delta = thisMonth.sessions - lastMonth.sessions;
  const daySessions = useMemo(
    () => (pickedDay ? sessions.filter((x) => x.date === pickedDay) : []),
    [sessions, pickedDay],
  );

  /** 点日历：当天只有一场 → 直接进详情；多场 → 弹选择列表 */
  const onPickDay = (date: string) => {
    const list = sessions.filter((x) => x.date === date);
    if (list.length === 1) navigate(`/session/${list[0].id}`);
    else if (list.length > 1) setPickedDay(date);
  };
  const selected = selGrade === null ? null : dist.find((d) => d.grade === selGrade) ?? null;

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="SEND IT. / STATS"
        title="数据"
        subtitle="岩壁不说谎，练了多少都记着。"
      />

      {!hasData && (
        <EmptyState
          title="账本还是空的"
          description="先去爬一条线，或者载入演示数据看看。"
          actionLabel="去记录"
          actionTo="/log"
          secondaryLabel="载入演示数据"
          onSecondary={() => setDemoAsk(true)}
        />
      )}

      {hasData && (
        <>
          {/* 第一层：核心数字 4 格 StatTile + 本月对比 + 本月战报焦点卡 */}
          <section className={styles.overview} aria-label="核心数据">
            <div className={styles.tiles}>
              <StatTile value={t.sessions} label="攀岩次数" unit="次" />
              <StatTile value={pct(t.sendRate)} label="完攀率" tone="send" />
              <StatTile
                value={t.hardestSend === null ? '—' : gradeLabel(t.hardestSend)}
                label="最高完攀"
              />
              <StatTile value={t.flashes} label="FLASH" unit="条" tone="flash" />
            </div>

            <p className={styles.monthCompare}>
              <span>共 {t.climbs} 条线路</span>
              <span aria-hidden="true">·</span>
              <span>
                本月 {thisMonth.sessions} 次 / 上月 {lastMonth.sessions} 次
                {delta > 0 && <b className={styles.deltaUp}> +{delta}</b>}
                {delta < 0 && <b className={styles.deltaDown}> {delta}</b>}
              </span>
            </p>

            <Link to={`/report/${ym}`} className={styles.reportLink}>
              <Card variant="paper" pad="md" className={styles.reportCard}>
                <span className={styles.reportMain}>
                  <span className={styles.reportTitle}>本月战报</span>
                  <span className={styles.reportSub}>{monthCn(ym)} · 7 张卡，可分享</span>
                </span>
                <span className={styles.reportArrow} aria-hidden="true">→</span>
              </Card>
            </Link>
          </section>

          {/* 第二层：难度分布 */}
          <section className={styles.section} aria-labelledby="grade-title">
            <SectionHeader title={<span id="grade-title">难度分布</span>} meta={`${t.climbs} 条`} />
            <Card variant="raised" pad="md" className={styles.chartCard}>
              <GradeBars
                data={dist}
                height={200}
                sendColor="var(--surface-paper)"
                flashColor="var(--flash)"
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
                  <span className={styles.detailHint}>点或横向滑过柱子，看这一级的细节</span>
                )}
              </p>
              <div className={styles.legend}>
                <span className={styles.legendItem}><i className={styles.swatchSend} />完攀</span>
                <span className={styles.legendItem}><i className={styles.swatchFlash} />FLASH</span>
                <span className={styles.legendItem}><i className={styles.swatchProject} />未完成</span>
              </div>
            </Card>
          </section>

          {/* 第三层：月度趋势 */}
          <section className={styles.section} aria-labelledby="trend-title">
            <SectionHeader
              title={<span id="trend-title">月度趋势</span>}
              action={(
                <div className={styles.chips} role="group" aria-label="时间范围">
                  {[6, 12].map((m) => (
                    <Chip
                      key={m}
                      surface="dark"
                      tone="paper"
                      size="sm"
                      selected={months === m}
                      onClick={() => setMonths(m)}
                    >
                      {m} 月
                    </Chip>
                  ))}
                </div>
              )}
            />
            <Card variant="raised" pad="md" className={styles.chartCard}>
              <TrendChart
                data={buckets}
                height={190}
                barColor="var(--surface-paper)"
                lineColor="var(--accent)"
              />
              <div className={styles.legend}>
                <span className={styles.legendItem}><i className={styles.swatchSend} />线路数</span>
                <span className={styles.legendItem}><i className={styles.swatchRate} />完攀率</span>
              </div>
            </Card>
          </section>

          {/* 折叠深层数据：长期成长曲线 & 出勤热力日历（默认收起） */}
          <div className={styles.disclosures}>
            <Disclosure
              title="长期成长曲线"
              summary={t.hardestSend !== null ? `最高 ${gradeLabel(t.hardestSend)}` : '暂无完攀'}
            >
              <div className={styles.discStack}>
                <GrowthLine data={growth} height={190} />
                <p className={styles.detail}>每月最高完攀难度 · 空月断线，别骗自己</p>
              </div>
            </Disclosure>

            <Disclosure
              title="出勤热力日历"
              summary={`近 12 周 · 连击 ${st.currentWeeks} 周`}
              open={heatOpen}
              onOpenChange={setHeatOpen}
            >
              <div className={styles.discStack}>
                <Heatmap cells={heat} onPickDay={onPickDay} interactive={heatOpen} />
                <p className={styles.detail}>点亮着的岩点，看那天爬了什么</p>

                <div className={styles.streak} aria-label="周连击">
                  <span className={styles.streakIcon}>
                    <BadgeIcon icon="streak" size={28} />
                  </span>
                  <div className={styles.streakMain}>
                    <span className={styles.streakNum}>{st.currentWeeks}</span>
                    <span className={styles.streakUnit}>周连击</span>
                  </div>
                  <div className={styles.streakMeta}>
                    <span>最佳 {st.bestWeeks} 周</span>
                    <span>{st.currentWeeks > 0 ? '别断，手感会跑' : '这周还没去？岩壁在等你'}</span>
                  </div>
                </div>
              </div>
            </Disclosure>
          </div>
        </>
      )}

      <p className={styles.footnote}>数据都存在这台设备上 · 没有上传过任何地方</p>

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
        open={pickedDay !== null && daySessions.length > 1}
        onClose={() => setPickedDay(null)}
        surface="dark"
        title={pickedDay ? `${pickedDay} · ${weekdayCn(pickedDay)}` : ''}
        subtitle={`这天去了 ${daySessions.length} 次，看哪一次？`}
      >
        <div className={styles.dayList}>
          {daySessions.map((x) => {
            const sends = x.climbs.filter((c) => c.result !== 'project').length;
            return (
              <ListRow
                key={x.id}
                title={`${timeOf(x.startedAt)} · ${x.gym ?? '未命名岩馆'}`}
                subtitle={`${x.climbs.length} 条 · 完攀 ${sends}`}
                onClick={() => { setPickedDay(null); navigate(`/session/${x.id}`); }}
              />
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
