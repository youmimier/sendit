import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { evaluate, type BadgeState } from '@/lib/achievements';
import { useLockBodyScroll } from '@/ui/useLockBodyScroll';
import BadgeIcon from '@/features/badges/BadgeIcon';
import BadgeUnlock from '@/features/badges/BadgeUnlock';
import styles from './Badges.module.css';

const TIER_CN: Record<string, string> = { common: '普通', rare: '稀有', epic: '史诗' };

function BadgeCard({ state, onClick }: { state: BadgeState; onClick: () => void }) {
  const { def, unlocked, progress, unlockedOn } = state;
  const ratio = Math.max(0, Math.min(1, progress / def.target));

  return (
    <button
      type="button"
      className={`${styles.card} ${unlocked ? `${styles.unlocked} ${styles[`tierBg_${def.tier}`]}` : styles.locked}`}
      onClick={onClick}
    >
      <span className={`${styles.tierDot} ${styles[`tier_${def.tier}`]}`} aria-hidden="true" />
      <span className={styles.cardIcon}>
        <BadgeIcon icon={def.icon} size={34} />
      </span>
      <span className={styles.cardName}>{def.name}</span>
      <span className={styles.cardEn}>{def.en}</span>
      {unlocked ? (
        <span className={styles.cardDate}>{unlockedOn ?? '已解锁'}</span>
      ) : (
        <>
          <span className={styles.cardBar} aria-hidden="true">
            <i style={{ width: `${ratio * 100}%` }} />
          </span>
          <span className={styles.cardProgress}>{progress}/{def.target}</span>
        </>
      )}
    </button>
  );
}

export default function BadgesPage() {
  const sessions = useStore((s) => s.sessions);
  const states = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = states.filter((s) => s.unlocked);
  const locked = states.filter((s) => !s.unlocked);
  const [selected, setSelected] = useState<BadgeState | null>(null);
  const [preview, setPreview] = useState<BadgeState | null>(null);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // 详情弹层:锁背景滚动、Esc 关闭、打开时把焦点移进弹层、关闭后还给原来的卡片
  useLockBodyScroll(selected !== null);

  useEffect(() => {
    if (!selected) return;
    const lastFocus = document.activeElement;
    const timer = window.setTimeout(() => sheetCloseRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelected(null);
        return;
      }
      // 焦点圈在弹层里:Tab 到最后一个可聚焦元素后回到第一个
      if (e.key !== 'Tab') return;
      const root = sheetRef.current;
      if (!root) return;
      const items = [...root.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.hasAttribute('disabled'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      if (lastFocus instanceof HTMLElement) lastFocus.focus();
    };
  }, [selected]);

  const ratio = states.length === 0 ? 0 : unlocked.length / states.length;

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <span className={styles.kicker}>SEND IT. / BADGES</span>
        <h1 className={styles.title}>徽章</h1>
        <p className={styles.sub}>每一块贴纸,都是你在墙上待过的证据。</p>
      </header>

      <section className={styles.summary} aria-label="解锁进度">
        <div className={styles.summaryTop}>
          <span className={styles.summaryNum}>
            {unlocked.length}
            <small> / {states.length}</small>
          </span>
          <span className={styles.summaryLabel}>已解锁</span>
        </div>
        <div className={styles.summaryBar} aria-hidden="true">
          <i style={{ width: `${ratio * 100}%` }} />
        </div>
        {unlocked.length === 0 && (
          <p className={styles.summaryHint}>
            第一块贴纸就在第一条线后面。<Link to="/log" className={styles.link}>去爬一条</Link>
          </p>
        )}
      </section>

      <section aria-labelledby="unlocked-title">
        <div className={styles.sectionHead}>
          <h2 id="unlocked-title" className={styles.h2}>已解锁</h2>
          <span className={styles.count}>{unlocked.length}</span>
        </div>
        {unlocked.length > 0 ? (
          <div className={styles.grid}>
            {unlocked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <p className={styles.placeholder}>还空着。别急,第一条完攀就来了。</p>
        )}
      </section>

      <section aria-labelledby="locked-title">
        <div className={styles.sectionHead}>
          <h2 id="locked-title" className={styles.h2}>还差一点</h2>
          <span className={styles.count}>{locked.length}</span>
        </div>
        {locked.length > 0 ? (
          <div className={styles.grid}>
            {locked.map((s) => (
              <BadgeCard key={s.def.id} state={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        ) : (
          <p className={styles.placeholder}>全部拿完了。你是真的常驻。</p>
        )}
      </section>

      <p className={styles.footnote}>徽章由本地数据实时计算 · 换设备请先导出 JSON</p>

      {/* 挂到 body:AppShell 的 <main> 是 stacking context,放页面里会被底部导航盖住 */}
      {selected && createPortal(
        <div className={styles.sheetOverlay} onClick={() => setSelected(null)} role="presentation">
          <div
            ref={sheetRef}
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label={selected.def.name}
            onClick={(e) => e.stopPropagation()}
          >
            <span className={styles.grip} aria-hidden="true" />
            <button
              ref={sheetCloseRef}
              type="button"
              className={styles.sheetClose}
              onClick={() => setSelected(null)}
              aria-label="关闭"
            >
              ×
            </button>
            <span className={styles.sheetIcon}>
              <BadgeIcon icon={selected.def.icon} size={56} />
            </span>
            <h3 className={styles.sheetName}>{selected.def.name}</h3>
            <span className={styles.sheetEn}>{selected.def.en}</span>
            <span className={styles.tierTag}>
              <i className={`${styles.tierDot} ${styles[`tier_${selected.def.tier}`]}`} aria-hidden="true" />
              {TIER_CN[selected.def.tier] ?? '普通'}
            </span>
            <p className={styles.sheetDesc}>{selected.def.desc}</p>

            <div className={styles.sheetProgress}>
              <div className={styles.sheetBar} aria-hidden="true">
                <i style={{ width: `${Math.min(1, selected.progress / selected.def.target) * 100}%` }} />
              </div>
              <span className={styles.sheetProgressText}>
                {selected.unlocked
                  ? `已解锁${selected.unlockedOn ? ` · ${selected.unlockedOn}` : ''}`
                  : `进度 ${Math.min(selected.progress, selected.def.target)} / ${selected.def.target}`}
              </span>
            </div>

            {/* 开发期自测入口,生产构建里不渲染 */}
            {import.meta.env.DEV && (
              <button
                type="button"
                className={styles.previewBtn}
                onClick={() => setPreview(selected)}
              >
                预览解锁动效
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}

      {preview && <BadgeUnlock state={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
