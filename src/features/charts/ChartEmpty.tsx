import styles from './ChartEmpty.module.css';

export interface ChartEmptyProps {
  label: string;
  hint?: string;
  height?: number;
}

/** 图表空态占位：语义暗槽 + 虚线描边，无手写体与倾斜 */
export default function ChartEmpty({ label, hint, height = 160 }: ChartEmptyProps) {
  return (
    <div className={styles.empty} style={{ minHeight: height }}>
      <span className={styles.label}>{label}</span>
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  );
}
