import { BigBananaMark } from '@/ui/BananaArt';
import styles from './ChartEmpty.module.css';

export interface ChartEmptyProps {
  label: string;
  hint?: string;
  height?: number;
}

/** 图表空态占位：柔和暖灰凹槽 + 轻雕塑香蕉水印 */
export default function ChartEmpty({ label, hint, height = 160 }: ChartEmptyProps) {
  return (
    <div className={styles.empty} style={{ minHeight: height }}>
      <BigBananaMark size={34} subtle className={styles.mark} />
      <span className={styles.label}>{label}</span>
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  );
}
