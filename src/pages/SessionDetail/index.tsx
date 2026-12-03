// 占位页 —— 由 W2 实现。
import { useParams } from 'react-router-dom';
export default function SessionDetailPage() {
  const { id } = useParams();
  return (
    <div style={{ padding: 'var(--page-pad)' }}>
      <h1 style={{ fontFamily: 'var(--f-display)', fontSize: 40, color: 'var(--c-neon)', margin: 0 }}>SESSION</h1>
      <p style={{ fontFamily: 'var(--f-mono)' }}>/session/{id} · 待 W2 实现</p>
    </div>
  );
}
