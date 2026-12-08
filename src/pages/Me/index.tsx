import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { evaluate } from '@/lib/achievements';
import s from './Me.module.css';

const COMING = [
  { label: '攀岩搭子', desc: '找同馆的人一起爬' },
  { label: '社区排行', desc: '和附近的人比一比' },
  { label: '岩馆管理', desc: '收藏常去的馆和墙' },
  { label: '账号与云同步', desc: '多设备自动同步' },
];

export default function MePage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const badges = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = badges.filter((b) => b.unlocked).length;
  const climbs = useMemo(() => sessions.reduce((n, x) => n + x.climbs.length, 0), [sessions]);

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <span className={s.kicker}>SEND IT. / PROFILE</span>
        <h1 className={s.title}>我的</h1>
        <p className={s.sub}>本机数据 · 未开启云同步</p>
      </header>

      <section className={s.status} aria-label="同步状态">
        <div className={s.statusTop}>
          <span className={s.statusDot} aria-hidden="true" />
          <span className={s.statusLabel}>仅本机</span>
          <span className={s.statusMeta}>未开启云同步</span>
        </div>
        <p className={s.statusText}>
          {sessions.length} 次攀岩 · {climbs} 条线路 · {videos.length} 段视频
        </p>
        <Link to="/settings#backup" className={s.statusLink}>导出备份 →</Link>
      </section>

      <section className={s.group} aria-labelledby="mine-title">
        <h2 id="mine-title" className={s.h2}>我的记录</h2>
        <div className={s.list}>
          <Link to="/badges" className={s.row}>
            <span className={s.rowMain}>
              <span className={s.rowTitle}>徽章</span>
              <span className={s.rowDesc}>已解锁 {unlocked} / {badges.length}</span>
            </span>
            <span className={s.rowArrow} aria-hidden="true">→</span>
          </Link>
          <Link to="/videos" className={s.row}>
            <span className={s.rowMain}>
              <span className={s.rowTitle}>视频相册</span>
              <span className={s.rowDesc}>{videos.length} 段 · 只在这台手机上</span>
            </span>
            <span className={s.rowArrow} aria-hidden="true">→</span>
          </Link>
          <Link to="/insights" className={s.row}>
            <span className={s.rowMain}>
              <span className={s.rowTitle}>分析报告</span>
              <span className={s.rowDesc}>基于记录数据,不是 AI 看动作</span>
            </span>
            <span className={s.rowArrow} aria-hidden="true">→</span>
          </Link>
          <Link to="/settings#backup" className={s.row}>
            <span className={s.rowMain}>
              <span className={s.rowTitle}>数据备份</span>
              <span className={s.rowDesc}>导出 JSON · 换手机带走</span>
            </span>
            <span className={s.rowArrow} aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className={s.group} aria-labelledby="soon-title">
        <h2 id="soon-title" className={s.h2}>接下来</h2>
        <div className={s.list}>
          {COMING.map((x) => (
            <div key={x.label} className={`${s.row} ${s.rowOff}`} aria-disabled="true">
              <span className={s.rowMain}>
                <span className={s.rowTitle}>{x.label}</span>
                <span className={s.rowDesc}>{x.desc}</span>
              </span>
              <span className={s.soon}>即将上线</span>
            </div>
          ))}
        </div>
      </section>

      <p className={s.foot}>SEND IT. · 数据存在本机</p>
    </div>
  );
}
