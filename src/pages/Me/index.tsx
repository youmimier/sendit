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
        <span className={s.kicker}>PROFILE</span>
        <h1 className={s.title}>我的</h1>
      </header>

      <section className={s.vault} aria-label="同步状态">
        <div className={s.vaultTop}>
          <span className={s.localBadge}>
            <span className={s.statusDot} aria-hidden="true" />
            仅本机存储
          </span>
          <Link to="/settings#backup" className={s.vaultBackup}>
            导出备份 →
          </Link>
        </div>
        <div className={s.vaultNums}>
          <div className={s.vaultCell}>
            <span className={s.vaultVal}>{sessions.length}</span>
            <span className={s.vaultLbl}>场攀岩</span>
          </div>
          <div className={s.vaultCell}>
            <span className={s.vaultVal}>{climbs}</span>
            <span className={s.vaultLbl}>条线路</span>
          </div>
          <div className={s.vaultCell}>
            <span className={s.vaultVal}>{videos.length}</span>
            <span className={s.vaultLbl}>段视频</span>
          </div>
        </div>
      </section>

      <section className={s.group} aria-labelledby="mine-title">
        <h2 id="mine-title" className={s.h2}>我的工具箱</h2>
        <div className={s.bento}>
          <Link to="/badges" className={s.tile}>
            <span className={s.tileIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="9" r="5" />
                <path d="M8.5 13.5 7 21l5-2.5L17 21l-1.5-7.5" />
              </svg>
            </span>
            <span className={s.tileTitle}>徽章墙</span>
            <span className={s.tileMeta}>已解锁 {unlocked} / {badges.length}</span>
          </Link>

          <Link to="/videos" className={s.tile}>
            <span className={s.tileIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="6" width="14" height="12" rx="2.5" />
                <path d="m17 10 4-2.5v9L17 14" />
              </svg>
            </span>
            <span className={s.tileTitle}>视频相册</span>
            <span className={s.tileMeta}>{videos.length} 段本机视频</span>
          </Link>

          <Link to="/insights" className={s.tile}>
            <span className={s.tileIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 18l5-6 4 3 7-8" />
                <circle cx="20" cy="7" r="1.5" />
              </svg>
            </span>
            <span className={s.tileTitle}>分析报告</span>
            <span className={s.tileMeta}>评分与教练便签</span>
          </Link>

          <Link to="/settings#backup" className={s.tile}>
            <span className={s.tileIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 4v11m0 0 4-4m-4 4-4-4" />
                <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
            </span>
            <span className={s.tileTitle}>数据备份</span>
            <span className={s.tileMeta}>导入导出 JSON</span>
          </Link>
        </div>
      </section>

      <section className={s.group} aria-labelledby="soon-title">
        <h2 id="soon-title" className={s.h2}>即将推出</h2>
        <div className={s.soonCard}>
          {COMING.map((x) => (
            <div key={x.label} className={s.soonRow} aria-disabled="true">
              <span className={s.soonMain}>
                <span className={s.soonTitle}>{x.label}</span>
                <span className={s.soonDesc}>{x.desc}</span>
              </span>
              <span className={s.soonTag}>规划中</span>
            </div>
          ))}
        </div>
      </section>

      <p className={s.foot}>SEND IT. 岩记 · 数据完全留在你的设备</p>
    </div>
  );
}
