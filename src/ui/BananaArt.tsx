import { useId } from 'react';
import { cx } from './cx';

export interface BananaArtProps {
  size?: number;
  className?: string;
  /** 是否开启轻微漂浮呼吸感 */
  floating?: boolean;
  /** 柔和纯色剪影（用于卡片背景水印） */
  subtle?: boolean;
}

/**
 * 极简立体「攀岩小猴」品牌超级符号（保留 BigBananaMark 导出名兼容全站引用）：
 * 圆润对称猴耳 + 立体焦糖头型 + 奶油心形脸庞 + 俏皮头顶呆毛，适合徽章、海报与背景水印。
 */
export function BigBananaMark({ size = 40, className, floating, subtle }: BananaArtProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `mk-fur-${uid}`;
  const gFace = `mk-face-${uid}`;

  if (subtle) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className={cx('si-banana-mark-subtle', floating && 'si-banana-float', className)}
      >
        <circle cx="24" cy="60" r="14" fill="rgba(255, 255, 255, 0.24)" />
        <circle cx="96" cy="60" r="14" fill="rgba(255, 255, 255, 0.24)" />
        <ellipse cx="60" cy="62" rx="36" ry="33" fill="rgba(255, 255, 255, 0.24)" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={cx('si-banana-mark', floating && 'si-banana-float', className)}
    >
      <defs>
        <linearGradient id={gFur} x1="26" y1="24" x2="94" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC883C" />
          <stop offset="55%" stopColor="#B05E22" />
          <stop offset="100%" stopColor="#843E12" />
        </linearGradient>
        <linearGradient id={gFace} x1="36" y1="44" x2="84" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2DA" />
          <stop offset="100%" stopColor="#F8D29C" />
        </linearGradient>
      </defs>

      {/* 圆耳 */}
      <circle cx="22" cy="60" r="14" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="23" cy="60" r="7.2" fill={`url(#${gFace})`} />
      <circle cx="98" cy="60" r="14" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="97" cy="60" r="7.2" fill={`url(#${gFace})`} />

      {/* 头顶俏皮呆毛 */}
      <path d="M56 30 C55 18, 66 16, 68 24 C72 20, 77 25, 71 32" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* 主头轮廓 */}
      <ellipse cx="60" cy="62" rx="36" ry="32" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />

      {/* 奶油心形脸庞 */}
      <path
        d="M60 49 C52 43, 34 46, 33 61 C31 73, 39 87, 60 88 C81 87, 89 73, 87 61 C86 46, 68 43, 60 49 Z"
        fill={`url(#${gFace})`}
      />

      {/* 元气表情 */}
      <circle cx="48" cy="62" r="4.8" fill="#1B1917" />
      <circle cx="46.6" cy="60.4" r="1.6" fill="#FFFFFF" />
      <circle cx="72" cy="62" r="4.8" fill="#1B1917" />
      <circle cx="70.6" cy="60.4" r="1.6" fill="#FFFFFF" />
      <ellipse cx="39" cy="70" rx="4.8" ry="2.6" fill="#FF785A" opacity="0.55" />
      <ellipse cx="81" cy="70" rx="4.8" ry="2.6" fill="#FF785A" opacity="0.55" />
      <ellipse cx="60" cy="69" rx="2.8" ry="1.8" fill="#6B3410" />
      <path d="M51 75 Q60 83 69 75" stroke="#1B1917" strokeWidth="3.1" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** 英雄卡攀岩小猴组合：极柔和漫射日光 + 悬浮柔影 */
export function BigBananaHeroArt({ className }: { className?: string }) {
  return (
    <div className={cx('si-banana-hero-art', className)} aria-hidden="true">
      <div className="si-banana-glow" />
      <div className="si-banana-shadow" />
      <BigBananaMark size={146} floating className="si-banana-hero-svg" />
    </div>
  );
}

/** 轻量闪光星芒（用于战绩里程碑 / 成就高亮） */
export function BigBananaSpark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 2.5 14.3 9.7 21.5 12 14.3 14.3 12 21.5 9.7 14.3 2.5 12 9.7 9.7 12 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
