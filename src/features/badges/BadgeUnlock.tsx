import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { BadgeState } from '@/lib/achievements';
import { useLockBodyScroll } from '@/ui/useLockBodyScroll';
import { BigBananaMark, BigBananaSpark, haptic } from '@/ui';
import BadgeIcon from './BadgeIcon';
import { badgeUnlockView } from './unlock';
import styles from './BadgeUnlock.module.css';

export interface BadgeUnlockProps {
  /** 单个徽章(徽章页预览等) */
  state?: BadgeState;
  /** 一次解锁多个:合并成一层显示,不再连弹 */
  states?: BadgeState[];
  /** 点击遮罩 / 按钮 / 到时后回调;不传则只能靠父组件控制卸载 */
  onClose?: () => void;
  /** 自动关闭毫秒数;0 = 不自动关 */
  autoHideMs?: number;
}

/** Apple Watch Award 解锁时刻：3D 金属大香蕉金圆章弹簧降落 + 阳光射线。单徽章与多徽章共用单层。 */
export default function BadgeUnlock({ state, states, onClose, autoHideMs = 2800 }: BadgeUnlockProps) {
  const list = states && states.length > 0 ? states : state ? [state] : [];
  // 父组件每秒都会重渲染(计时器),onClose 每次都是新函数;
  // 放到 ref 里,自动关闭计时器才不会被反复重置(否则永远不会自动关)。
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!onClose || autoHideMs <= 0) return;
    const timer = window.setTimeout(() => closeRef.current?.(), autoHideMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoHideMs]);

  // 弹层期间锁背景滚动;Esc 关闭;焦点移进「收下」,关闭后还给原处
  const open = list.length > 0;
  const btnRef = useRef<HTMLButtonElement>(null);
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    haptic('success');
    const lastFocus = document.activeElement;
    const timer = window.setTimeout(() => btnRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      if (lastFocus instanceof HTMLElement) lastFocus.focus();
    };
  }, [open]);

  if (list.length === 0) return null;

  const view = badgeUnlockView(list);
  const tier = list[0].def.tier;
  const extraIcons = list.slice(3);

  // 挂到 body:AppShell 的 <main> 自带 stacking context,页面内 fixed 会压不过底部导航
  return createPortal(
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={view.ariaLabel}
      onClick={onClose}
    >
      <div className={`${styles.card} ${styles[tier]}`} onClick={(e) => e.stopPropagation()}>
        <div className={styles.stage} aria-hidden="true">
          <div className={styles.raysWrap}>
            <div className={styles.rays} />
          </div>
          <div className={styles.aura} />
          <span className={styles.sparkLeft}>
            <BigBananaSpark size={16} />
          </span>
          <span className={styles.sparkRight}>
            <BigBananaSpark size={12} />
          </span>

          <div className={`${styles.medallion} ${styles[`med_${tier}`]}`}>
            <div className={styles.medallionRing}>
              <div className={styles.medallionFace}>
                {view.multiple ? (
                  <BigBananaMark size={50} className={styles.medBanana} />
                ) : (
                  <BadgeIcon icon={list[0].def.icon} size={46} />
                )}
              </div>
            </div>
          </div>
        </div>

        <span className={styles.kicker}>{view.kicker}</span>
        <h2 className={styles.name}>{view.title}</h2>
        <span className={styles.en}>{view.english}</span>

        {view.multiple ? (
          <>
            <div className={styles.icons} aria-hidden="true">
              {list.slice(0, 3).map((b) => (
                <span key={b.def.id} className={`${styles.miniIcon} ${styles[`mini_${b.def.tier}`]}`}>
                  <BadgeIcon icon={b.def.icon} size={22} />
                </span>
              ))}
              {extraIcons.length > 0 && <span className={styles.moreIcons}>+{extraIcons.length}</span>}
            </div>
            <ul className={styles.list}>
              {list.map((b) => (
                <li key={b.def.id} className={styles.item}>
                  <span className={`${styles.itemDot} ${styles[`mini_${b.def.tier}`]}`} aria-hidden="true">
                    <BadgeIcon icon={b.def.icon} size={16} />
                  </span>
                  <span className={styles.itemBody}>
                    <span className={styles.itemName}>{b.def.name}</span>
                    <span className={styles.itemEn}>{b.def.en}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className={styles.desc}>{list[0].def.desc}</p>
        )}

        {onClose && (
          <button ref={btnRef} type="button" className={styles.close} onClick={onClose} aria-label="收下">
            收下
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
