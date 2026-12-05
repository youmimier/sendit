import { Link } from 'react-router-dom';
import s from './ComingSoon.module.css';

/** V2 新页面的占位:窗口交付前顶着用,交付后整页替换,不要在这里加逻辑。 */
export default function ComingSoon({ kicker, title, note }: { kicker: string; title: string; note: string }) {
  return (
    <div className={s.page}>
      <span className={s.kicker}>{kicker}</span>
      <h1 className={s.title}>{title}</h1>
      <p className={s.note}>{note}</p>
      <Link to="/" className={s.back}>回首页 →</Link>
    </div>
  );
}
