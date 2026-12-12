import { useEffect, useState, type ReactNode } from 'react';
import { haptic } from './haptic';

export interface StickyGlassBarProps {
  /** 滚动折叠后显示的简洁标题 */
  title: string;
  /** 标题左侧可选小图标/徽章 */
  leading?: ReactNode;
  /** 右侧快捷操作 */
  trailing?: ReactNode;
  /** 触发显示的垂直滚动阈值（px），默认 68 */
  threshold?: number;
}

/**
 * Apple iOS 18 Large Title 折叠吸顶毛玻璃导航条：
 * 页面下滑超过大标题后丝滑滑出，点按标题区域平滑回到顶部。
 */
export default function StickyGlassBar({
  title,
  leading,
  trailing,
  threshold = 68,
}: StickyGlassBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let raf = 0;
    const update = () => {
      raf = 0;
      setVisible(window.scrollY > threshold);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [threshold]);

  const scrollTop = () => {
    haptic('light');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      className="si-sticky-bar"
      data-visible={visible ? 'true' : 'false'}
      aria-hidden={!visible}
    >
      <button
        type="button"
        className="si-sticky-title-btn"
        onClick={scrollTop}
        tabIndex={visible ? 0 : -1}
        aria-label={`${title}，轻点回到顶部`}
      >
        {leading}
        <span>{title}</span>
      </button>
      {trailing ? <div className="si-sticky-trailing">{trailing}</div> : null}
    </div>
  );
}
