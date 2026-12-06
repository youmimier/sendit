import type { GymFeelStat } from '@/lib/insights';
import styles from './GymFeelCard.module.css';

export interface GymFeelCardProps {
  stat: GymFeelStat;
}

const pct = (part: number, whole: number) => (whole === 0 ? '0%' : `${Math.round((part / whole) * 100)}%`);

/**
 * 一家岩馆的体感分布。
 * 只陈述事实:**「你标了 12 条,其中 7 条觉得偏软」**,不说「所以这家馆软、你的分虚高」——
 * 因果判断要等评分公式用真实数据校准过再说。
 */
export default function GymFeelCard({ stat }: GymFeelCardProps) {
  const { gym, soft, fair, hard, labeled, unlabeled, conclusive, need } = stat;

  return (
    <article className={styles.card}>
      <span className={styles.tape} aria-hidden="true" />
      <div className={styles.head}>
        <h3 className={styles.gym}>{gym}</h3>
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
        <p className={styles.thin}>
          再记 <b>{need}</b> 条就能看出这家馆的倾向。现在 {labeled} 条,样本太少,说什么都是猜。
        </p>
      )}

      {unlabeled > 0 && (
        <p className={styles.unlabeled}>这家馆另有 {unlabeled} 条没标体感</p>
      )}
    </article>
  );
}
