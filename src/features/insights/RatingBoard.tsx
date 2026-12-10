import type { RatingConfidence } from '@/lib/score';
import Card from '@/ui/Card';
import RatingTrend, { type RatingPoint } from './RatingTrend';
import styles from './RatingBoard.module.css';

export interface RatingBoardProps {
  rating: number | null;
  confidence: RatingConfidence;
  /** 窗口内有效攀岩日数 */
  days: number;
  series: RatingPoint[];
  /** 有多少张 watch 便签，用来写那句话 */
  watchCount: number;
}

/**
 * 评分牌：整页唯一的纸白焦点卡（paper）。
 * 一个超大数字 + 一条小折线 + 一句人话，克制干净。
 * 样本不足时不给数字 —— 1 天的「评分」就是那天的日分，拿它当水平分会误导。
 */
export default function RatingBoard({ rating, confidence, days, series, watchCount }: RatingBoardProps) {
  const hasRating = confidence !== 'none' && rating !== null;
  const isProvisional = confidence === 'provisional';

  const sentence = !hasRating
    ? days === 0
      ? '窗口里还没有记录。爬一次，这里就有了第一笔。'
      : `才 ${days} 天，还不够判断。再爬几次就能看出趋势。`
    : isProvisional
      ? `才 ${days} 天，这个数先当参考——多爬几次它会稳下来。`
      : watchCount > 0
        ? `有 ${watchCount} 件事值得看一眼，往下翻。`
        : '没发现明显的问题，保持就行。';

  return (
    <Card variant="paper" pad="md" className={styles.board} aria-labelledby="rating-title">
      <div className={styles.head}>
        <span className={styles.label} id="rating-title">表现评分</span>
        {isProvisional && (
          <span className={styles.badge}>暂估</span>
        )}
      </div>

      <div className={styles.numberRow}>
        {hasRating ? (
          <span className={styles.number} aria-label={`表现评分 ${rating}`}>{rating}</span>
        ) : (
          <span className={styles.numberAlt}>还不够</span>
        )}
        <span className={styles.numberNote}>
          {hasRating ? '近 8 周最好的 6 天' : '数据太少，不给分'}
        </span>
      </div>

      <p className={styles.sentence}>{sentence}</p>

      <div className={styles.trend}>
        <RatingTrend data={series} height={74} />
      </div>
    </Card>
  );
}
