import type { GymFeelStat } from '@/lib/insights';
import styles from './GymFeelCard.module.css';

export interface GymFeelCardProps {
  stat: GymFeelStat;
  rank?: number;
}

const pct = (part: number, whole: number) => (whole === 0 ? '0%' : `${Math.round((part / whole) * 100)}%`);

/**
 * Apple Health 风格岩馆体感白卡：
 * 柔和排名角标 + 独立行归一岩馆名（严格保留 R4 归一展示）+ 清晰分段对比条。
 */
export default function GymFeelCard({ stat, rank }: GymFeelCardProps) {
  const { gym, soft, fair, hard, labeled, unlabeled, conclusive, need } = stat;

  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <div className={styles.gymWrap}>
          {rank !== undefined && (
            <span className={styles.rank} aria-hidden="true">
              {rank}
            </span>
          )}
          <h3 className={styles.gym}>{gym}</h3>
        </div>
        <span className={styles.count}>已标 {labeled} 条</span>
      </div>

      {conclusive ? (
        <>
          <div className={styles.bar} aria-hidden="true">
            {soft > 0 && <span className={styles.segSoft} style={{ flexGrow: soft }} />}
            {fair > 0 && <span className={styles.segFair} style={{ flexGrow: fair }} />}
            {hard > 0 && <span className={styles.segHard} style={{ flexGrow: hard }} />}
          </div>
          <dl className={styles.legend}>
            <div className={styles.legendItem}>
              <dt><i className={styles.dotSoft} aria-hidden="true" />偏软</dt>
              <dd>{pct(soft, labeled)}<em>{soft} 条</em></dd>
            </div>
            <div className={styles.legendItem}>
              <dt><i className={styles.dotFair} aria-hidden="true" />相当</dt>
              <dd>{pct(fair, labeled)}<em>{fair} 条</em></dd>
            </div>
            <div className={styles.legendItem}>
              <dt><i className={styles.dotHard} aria-hidden="true" />偏硬</dt>
              <dd>{pct(hard, labeled)}<em>{hard} 条</em></dd>
            </div>
          </dl>
        </>
      ) : (
        <div className={styles.thinBox}>
          <p className={styles.thin}>
            再标 <b>{need}</b> 条就能看出这家馆的定级倾向（当前 {labeled} 条，样本尚少）。
          </p>
        </div>
      )}

      {unlabeled > 0 && (
        <p className={styles.unlabeled}>另有 {unlabeled} 条未标体感</p>
      )}
    </article>
  );
}
