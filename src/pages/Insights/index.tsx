import { useMemo, useState } from 'react';
import { useStore } from '@/store';
import { buildReport, gymFeelStats } from '@/lib/insights';
import { SCORE_CONFIG } from '@/lib/score';
import RatingBoard from '@/features/insights/RatingBoard';
import CoachNote from '@/features/insights/CoachNote';
import GymFeelCard from '@/features/insights/GymFeelCard';
import PageHeader from '@/ui/PageHeader';
import SectionHeader from '@/ui/SectionHeader';
import Card from '@/ui/Card';
import Disclosure from '@/ui/Disclosure';
import EmptyState from '@/ui/EmptyState';
import ConfirmDialog from '@/ui/ConfirmDialog';
import { useToast } from '@/ui/Toast';
import styles from './Insights.module.css';

/**
 * 分析报告页。
 * 三条红线：只看记录数据（看不出动作）、叫「表现评分」、数据不够就说不够。
 */
const FEEL_DISPLAY_LIMIT = 5;

export default function InsightsPage() {
  const sessions = useStore((s) => s.sessions);
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();
  const [demoAsk, setDemoAsk] = useState(false);

  const report = useMemo(() => buildReport(sessions), [sessions]);
  // 标过体感的岩馆（全量，用来报「共几家」），陈列时最多 5 家；完整保留 R4 岩馆名归一聚合
  const allFeelStats = useMemo(
    () => gymFeelStats(sessions).filter((g) => g.labeled > 0),
    [sessions],
  );
  const feelStats = allFeelStats.slice(0, FEEL_DISPLAY_LIMIT);
  const watchCount = report.insights.filter((i) => i.kind === 'watch').length;
  const hasData = sessions.some((s) => Array.isArray(s.climbs) && s.climbs.length > 0);
  const needDays = Math.max(1, SCORE_CONFIG.ratingMinDays - report.days);

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="SEND IT. / INSIGHTS"
        title="分析"
        subtitle="只看记录的数字，克制陈述真实趋势。"
      />

      {!hasData ? (
        <EmptyState
          title="还没东西可分析"
          description="先去爬一条记下来。没数据的时候硬夸你，那叫忽悠。"
          actionLabel="去记录"
          actionTo="/log"
          secondaryLabel="载入演示数据"
          onSecondary={() => setDemoAsk(true)}
        />
      ) : (
        <>
          <RatingBoard
            rating={report.rating}
            confidence={report.confidence}
            days={report.days}
            series={report.series}
            watchCount={watchCount}
          />

          <section className={styles.section} aria-labelledby="notes-title">
            <SectionHeader
              title={<span id="notes-title">洞察便签</span>}
              meta={report.insights.length > 0 ? `${report.insights.length} 条` : undefined}
            />

            {report.insights.length === 0 ? (
              <Card variant="raised" pad="md" className={styles.thin}>
                <span className={styles.thinTitle}>还不够判断</span>
                <p className={styles.thinText}>
                  {report.tooThin
                    ? `再来 ${needDays} 次攀岩，趋势就有形了。现在下结论，说的多半是猜测。`
                    : '这段时间的数据里，没发现值得单独提醒的波动。这本身就是好消息。'}
                </p>
                {report.tooThin && (
                  <p className={styles.thinNote}>
                    评分需要近 {SCORE_CONFIG.rollingWeeks} 周内至少 {SCORE_CONFIG.ratingMinDays} 个攀岩日
                  </p>
                )}
              </Card>
            ) : (
              <div className={styles.notes}>
                {report.insights.map((insight, i) => (
                  <CoachNote key={insight.id} insight={insight} index={i} />
                ))}
              </div>
            )}
          </section>

          <section className={styles.section} aria-labelledby="feel-title">
            <SectionHeader
              title={<span id="feel-title">岩馆体感排行</span>}
              meta={allFeelStats.length > 0 ? `${allFeelStats.length} 家` : undefined}
            />

            {feelStats.length === 0 ? (
              <Card variant="raised" pad="md" className={styles.thin}>
                <p className={styles.thinText}>
                  你还没标过体感。编辑任意一条线路，就能给它标「偏软 / 相当 / 偏硬」—— 攒够 10 条，这里会清晰呈现每家馆的定级体感分布。
                </p>
              </Card>
            ) : (
              <div className={styles.feelList}>
                {feelStats.map((stat, idx) => (
                  <GymFeelCard key={stat.gym} stat={stat} rank={idx + 1} />
                ))}
              </div>
            )}

            {allFeelStats.length > feelStats.length && (
              <p className={styles.footNote}>
                这里展示标注最多的 {FEEL_DISPLAY_LIMIT} 家，你一共标过 {allFeelStats.length} 家岩馆。
              </p>
            )}
          </section>
        </>
      )}

      {/* 底部用优雅 Disclosure 收纳说明 */}
      <Disclosure title="分析说明与算法边界" summary="只看记录数据">
        <div className={styles.explainList}>
          <p className={styles.explainItem}>
            <strong>只看数字，不评动作：</strong>这份分析全部来自你本机记录的线路与体感，看不到你的发力与脚步。
          </p>
          <p className={styles.explainItem}>
            <strong>岩馆体感独立统计：</strong>体感标注只做记录展示，不修改 V 级，也不计入表现评分；同馆别名会自动归一合并。
          </p>
          <p className={styles.explainItem}>
            <strong>暂定算法：</strong>表现评分与洞察阈值会随着真实攀岩数据持续打磨优化。
          </p>
        </div>
      </Disclosure>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份示例战绩替换掉当前记录。想留着的话，先去设置里导出。"
        confirmText="载入演示"
        onCancel={() => setDemoAsk(false)}
        onConfirm={() => {
          setDemoAsk(false);
          loadDemo();
          toast('演示数据已载入 · 看看分析长什么样', { tone: 'orange' });
        }}
      />
    </div>
  );
}
