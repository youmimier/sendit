import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { buildReport, gymFeelStats } from '@/lib/insights';
import { SCORE_CONFIG } from '@/lib/score';
import RatingBoard from '@/features/insights/RatingBoard';
import CoachNote from '@/features/insights/CoachNote';
import GymFeelCard from '@/features/insights/GymFeelCard';
import ConfirmDialog from '@/ui/ConfirmDialog';
import { useToast } from '@/ui/Toast';
import styles from './Insights.module.css';

/**
 * 分析报告页。归「评分与分析」窗口。
 * 三条红线:只看记录数据(看不出动作)、叫「表现评分」、数据不够就说不够。
 */
/** 硬件:岩馆列表最多陈列几家,避免页面过长 */
const FEEL_DISPLAY_LIMIT = 5;

export default function InsightsPage() {
  const sessions = useStore((s) => s.sessions);
  const loadDemo = useStore((st) => st.loadDemo);
  const toast = useToast();
  const [demoAsk, setDemoAsk] = useState(false);

  const report = useMemo(() => buildReport(sessions), [sessions]);
  // 标过体感的岩馆(全量,用来报「共几家」),陈列时最多 5 家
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
      <header className={styles.hero}>
        <span className={styles.heroKicker}>SEND IT. / COACH NOTES</span>
        <h1 className={styles.title}>分析</h1>
        <p className={styles.sub}>只看你记下的数字。看不懂你的动作,但看得懂你的趋势。</p>
      </header>

      {!hasData ? (
        <div className={styles.empty}>
          <span className={styles.emptyTitle}>还没东西可分析</span>
          <p className={styles.emptyText}>
            先去爬一条线,记下来。有了几天的记录,这里才有话可说——没有数据的时候硬夸你,那叫忽悠。
          </p>
          <div className={styles.emptyActions}>
            <Link to="/log" className={styles.btnPrimary}>去记录</Link>
            <button type="button" className={styles.btnGhost} onClick={() => setDemoAsk(true)}>
              载入演示数据
            </button>
          </div>
        </div>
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
            <div className={styles.sectionHead}>
              <div>
                <span className={styles.kicker}>COACH NOTES</span>
                <h2 id="notes-title" className={styles.h2}>教练便签</h2>
              </div>
              {report.insights.length > 0 && (
                <span className={styles.sectionMeta}>{report.insights.length} 张</span>
              )}
            </div>

            {report.insights.length === 0 ? (
              <div className={styles.thin}>
                <span className={styles.thinTitle}>还不够判断</span>
                <p className={styles.thinText}>
                  {report.tooThin
                    ? `再来 ${needDays} 次攀岩,趋势就有形了。现在下结论,说的多半是我自己的想象。`
                    : '这段时间的数据里,没发现值得单独说一句的事。这本身也是好消息。'}
                </p>
                {report.tooThin && (
                  <p className={styles.thinNote}>评分需要近 {SCORE_CONFIG.rollingWeeks} 周内至少 {SCORE_CONFIG.ratingMinDays} 个攀岩日</p>
                )}
              </div>
            ) : (
              <div className={styles.notes}>
                {report.insights.map((insight, i) => (
                  <CoachNote key={insight.id} insight={insight} index={i} />
                ))}
              </div>
            )}
          </section>

          {hasData && (
            <section className={styles.section} aria-labelledby="feel-title">
              <div className={styles.sectionHead}>
                <div>
                  <span className={styles.kicker}>GYM FEEL</span>
                  <h2 id="feel-title" className={styles.h2}>岩馆体感</h2>
                </div>
                {allFeelStats.length > 0 && (
                  <span className={styles.sectionMeta}>{allFeelStats.length} 家</span>
                )}
              </div>

              {feelStats.length === 0 ? (
                <p className={styles.thin}>
                  你还没标过体感。编辑任意一条线路,就能给它标「偏软 / 相当 / 偏硬」—— 攒够 10 条,这里会告诉你哪家馆的定级和你自己的感受对不上。
                </p>
              ) : (
                <div className={styles.feelList}>
                  {feelStats.map((stat) => (
                    <GymFeelCard key={stat.gym} stat={stat} />
                  ))}
                </div>
              )}

              {allFeelStats.length > feelStats.length && (
                <p className={styles.footNote}>
                  这里只列标注最多的 {FEEL_DISPLAY_LIMIT} 家,你一共标过 {allFeelStats.length} 家岩馆。
                </p>
              )}

              <p className={styles.footNote}>
                体感只记录,不改难度,也不进表现评分。不同岩馆的 V 级本来就不可比,先把数据攒着。
              </p>
            </section>
          )}
        </>
      )}

      <footer className={styles.footer}>
        <p className={styles.disclaimer}>这份分析只来自你记录的数字,看不到你的动作。</p>
        <p className={styles.algo}>暂定算法 · 公式和阈值还会跟着真实数据调整</p>
      </footer>

      <ConfirmDialog
        open={demoAsk}
        title="载入演示数据?"
        message="会用一份示例战绩替换掉当前记录。想留着的话,先去设置里导出。"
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
