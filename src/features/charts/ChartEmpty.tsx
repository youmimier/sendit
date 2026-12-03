import styles from './ChartEmpty.module.css';

export interface ChartEmptyProps {
  label: string;
  hint?: string;
  height?: number;
}

/** 图表空态占位:纸白虚线框 + 手写提示,不破坏整体风格 */
export default function ChartEmpty({ label, hint, height = 160 }: ChartEmptyProps) {
  return (
    <div className={styles.empty} style={{ minHeight: height }}>
      <span className={styles.label}>{label}</span>
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  );
}
