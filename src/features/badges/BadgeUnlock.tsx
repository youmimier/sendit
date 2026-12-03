import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { BadgeState } from '@/lib/achievements';
import BadgeIcon from './BadgeIcon';
import styles from './BadgeUnlock.module.css';

export interface BadgeUnlockProps {
  state: BadgeState;
  /** 点击遮罩 / 按钮 / 到时后回调;不传则只能靠父组件控制卸载 */
  onClose?: () => void;
  /** 自动关闭毫秒数;0 = 不自动关 */
  autoHideMs?: number;
}

/** 解锁动效:贴纸砸落。给小结弹层、徽章页复用。 */
export default function BadgeUnlock({ state, onClose, autoHideMs = 2800 }: BadgeUnlockProps) {
  useEffect(() => {
    if (!onClose || autoHideMs <= 0) return;
    const timer = window.setTimeout(onClose, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [onClose, autoHideMs]);

  const tier = state.def.tier;

  // 挂到 body:AppShell 的 <main> 自带 stacking context,页面内 fixed 会压不过底部导航
  return createPortal(
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={`解锁徽章:${state.def.name}`}
      onClick={onClose}
    >
      <div className={`${styles.card} ${styles[tier]}`} onClick={(e) => e.stopPropagation()}>
        <span className={styles.kicker}>NEW BADGE / 解锁</span>
        <span className={styles.icon}>
          <BadgeIcon icon={state.def.icon} size={76} />
        </span>
        <span className={styles.name}>{state.def.name}</span>
        <span className={styles.en}>{state.def.en}</span>
        <p className={styles.desc}>{state.def.desc}</p>
        {onClose && (
          <button type="button" className={styles.close} onClick={onClose} aria-label="关闭">
            收下
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
