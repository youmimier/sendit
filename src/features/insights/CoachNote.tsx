import { useId, useState } from 'react';
import type { Insight } from '@/lib/insights';
import styles from './CoachNote.module.css';

export interface CoachNoteProps {
  insight: Insight;
  /** 入场延迟序号（保留接口兼容） */
  index?: number;
}

const KIND_LABEL: Record<Insight['kind'], string> = {
  watch: '留意',
  good: '不错',
  info: '观察',
};

/**
 * 一条教练便签：--surface-1 普通卡 + 语义色条/标签 + 结论正文 + 可折叠「依据」。
 */
export default function CoachNote({ insight }: CoachNoteProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <article className={`${styles.note} ${styles[insight.kind]}`}>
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
        <span className={styles.toggleText}>{open ? '收起依据' : '查看依据'}</span>
        <span className={`${styles.chev} ${open ? styles.chevOpen : ''}`} aria-hidden="true">▾</span>
      </button>

      <div id={panelId} className={styles.panel} data-open={open ? 'true' : undefined} aria-hidden={!open}>
        <div className={styles.panelInner}>
          <div className={styles.panelBody}>
            <dl className={styles.evidence}>
              {insight.evidence.map((e) => (
                <div key={e.label} className={styles.evidenceRow}>
                  <dt className={styles.evidenceLabel}>{e.label}</dt>
                  <dd className={styles.evidenceValue}>{e.value}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.minData}>判断门槛：{insight.minData}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
