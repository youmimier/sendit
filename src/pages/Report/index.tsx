// 月度战报路由页(/report/:ym)。实现全部在 features/report,便于主控 / 其他窗口复用 MonthReport 组件。
import { useParams } from 'react-router-dom';
import { MonthReport } from '@/features/report/MonthReport';

export default function ReportPage() {
  const { ym } = useParams<{ ym?: string }>();
  return <MonthReport ymParam={ym} />;
}
