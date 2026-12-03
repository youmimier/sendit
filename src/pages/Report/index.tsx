// 占位页 —— 由 W4 实现。
import { useParams } from 'react-router-dom';
export default function ReportPage() {
  const { ym } = useParams();
  return (
    <div style={{ padding: 'var(--page-pad)' }}>
      <h1 style={{ fontFamily: 'var(--f-display)', fontSize: 40, color: 'var(--c-neon)', margin: 0 }}>REPORT</h1>
      <p style={{ fontFamily: 'var(--f-mono)' }}>/report/{ym} · 待 W4 实现</p>
    </div>
  );
}
