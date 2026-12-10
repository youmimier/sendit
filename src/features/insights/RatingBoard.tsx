import type { RatingConfidence } from '@/lib/score';
import Card from '@/ui/Card';
import { BigBananaMark } from '@/ui/BananaArt';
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
 * 表现评分英雄卡：大香蕉金焦点面 + 超大数字 + 趋势折线 + 简明结论。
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
        : '状态稳定，没发现明显波动，保持节奏就行。';

  return (
    <Card variant="banana" pad="lg" className={styles.board} aria-labelledby="rating-title">
      <div className={styles.art} aria-hidden="true">
        <BigBananaMark size={128} subtle className={styles.banana} />
      </div>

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
          {hasRating ? '近 8 周最好的 6 天' : '数据太少，暂不给分'}
        </span>
      </div>

      <p className={styles.sentence}>{sentence}</p>

      <div className={styles.trend}>
        <RatingTrend data={series} height={76} />
      </div>
    </Card>
  );
}
