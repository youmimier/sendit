import { useId, useState, type CSSProperties } from 'react';
import type { Insight, InsightKind } from '@/lib/insights';
import styles from './CoachNote.module.css';

export interface CoachNoteProps {
  insight: Insight;
  /** 第几张,用于入场错峰 */
  index?: number;
}

const KIND_LABEL: Record<InsightKind, string> = {
  watch: '留意',
  good: '不错',
  info: '信息',
};

/**
 * 教练便签。watch 橙、good 荧光绿、info 纸白。
 * 结论放正文,数字收进「依据」—— 先给判断,再给证据,别让人先读数字。
 */
export default function CoachNote({ insight, index = 0 }: CoachNoteProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <article
      className={`${styles.note} ${styles[insight.kind]}`}
      style={{ '--i': index } as CSSProperties}
    >
      <span className={styles.tape} aria-hidden="true" />
      <div className={styles.head}>
        <span className={styles.kind}>{KIND_LABEL[insight.kind]}</span>
        <h3 className={styles.title}>{insight.title}</h3>
      </div>

      <p className={styles.body}>{insight.body}</p>

      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.toggleText}>依据</span>
        <span className={`${styles.chev} ${open ? styles.chevOpen : ''}`} aria-hidden="true">▾</span>
      </button>

      <div id={panelId} className={styles.panel} hidden={!open}>
        <dl className={styles.evidence}>
          {insight.evidence.map((e) => (
            <div key={e.label} className={styles.evidenceRow}>
              <dt className={styles.evidenceLabel}>{e.label}</dt>
              <dd className={styles.evidenceValue}>{e.value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.minData}>能不能说这话:{insight.minData}</p>
      </div>
    </article>
  );
}
