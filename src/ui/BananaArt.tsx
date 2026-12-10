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
 * 精雕 3D 雕塑级「大香蕉」超级符号：
 * 优雅修长的自然弯弧（3.3:1 黄金比例）+ 真实三棱立体受光面（阳光奶油顶面 / 饱和大香蕉主面 / 暖琥珀背光面 + 底部柔反光）
 * + 修长自然果颈与微青过渡 + 精致小巧果尾，呈现苹果/皮克斯级烤漆雕塑质感。
 */
export function BigBananaMark({ size = 40, className, floating, subtle }: BananaArtProps) {
  const uid = useId().replace(/:/g, '');
  const gMain = `bn-main-${uid}`;
  const gTop = `bn-top-${uid}`;
  const gShade = `bn-shade-${uid}`;
  const gBounce = `bn-bounce-${uid}`;
  const gNeck = `bn-neck-${uid}`;
  const gStem = `bn-stem-${uid}`;
  const gGloss = `bn-gloss-${uid}`;
  const fBlur = `bn-blur-${uid}`;

  // 修长优雅、饱满流畅的真实香蕉主轮廓（右上修长果颈 → 舒展丰润果腹 → 左下轻巧收尖）
  const bodyPath =
    'M 91.5 23.5 ' +
    'C 96.5 32.5, 102.5 52, 95 72.5 ' +
    'C 87.2 93.8, 66.5 107.8, 41.2 106.8 ' +
    'C 27.6 106.2, 16.4 100.8, 10.6 93.8 ' +
    'C 9.2 92.1, 10.1 89.2, 12.4 88.8 ' +
    'C 26.8 86.2, 43.8 81.2, 57.6 70.6 ' +
    'C 71.8 59.6, 80.5 43.2, 83.2 26.2 ' +
    'C 83.8 22.8, 86.2 20.6, 88.8 21.2 ' +
    'C 90.1 21.5, 90.9 22.4, 91.5 23.5 Z';

  // 修长微弯木质果蒂（无缝衔接到果颈）
  const stemPath =
    'M 84.4 23.2 ' +
    'C 85.4 17.8, 87.2 12.4, 89.8 8.8 ' +
    'C 90.8 7.5, 93.4 8.2, 93.2 10.2 ' +
    'C 92.8 14.4, 91.4 19.2, 90.2 23.8 ' +
    'C 88.6 25.2, 85.6 24.8, 84.4 23.2 Z';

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
        <path d={stemPath} fill="rgba(255, 255, 255, 0.24)" />
        <path d={bodyPath} fill="rgba(255, 255, 255, 0.24)" />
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
        {/* 主棱面：饱满阳光大香蕉黄 */}
        <linearGradient id={gMain} x1="20" y1="30" x2="96" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF275" />
          <stop offset="40%" stopColor="#FFD819" />
          <stop offset="78%" stopColor="#FFBC00" />
          <stop offset="100%" stopColor="#EE9B00" />
        </linearGradient>

        {/* 上受光棱面：细腻奶油亮金 */}
        <linearGradient id={gTop} x1="84" y1="24" x2="18" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBC2" />
          <stop offset="48%" stopColor="#FFEB5E" />
          <stop offset="100%" stopColor="#FFD524" />
        </linearGradient>

        {/* 下背光立体棱面：暖琥珀深度 */}
        <linearGradient id={gShade} x1="94" y1="42" x2="26" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F29E00" stopOpacity="0.62" />
          <stop offset="52%" stopColor="#D67900" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#B86200" stopOpacity="0.46" />
        </linearGradient>

        {/* 底部柔和环境反光（经典 3D 棚拍立体感） */}
        <linearGradient id={gBounce} x1="86" y1="78" x2="34" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE566" stopOpacity="0" />
          <stop offset="45%" stopColor="#FFF3A8" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#FFE566" stopOpacity="0" />
        </linearGradient>

        {/* 果颈自然浅青绿过渡 */}
        <linearGradient id={gNeck} x1="88" y1="20" x2="80" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8DB82A" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#C4D838" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#FFE347" stopOpacity="0" />
        </linearGradient>

        {/* 修长木质果蒂 */}
        <linearGradient id={gStem} x1="92" y1="8" x2="85" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5C3E1E" />
          <stop offset="52%" stopColor="#7C5C2E" />
          <stop offset="100%" stopColor="#94B530" />
        </linearGradient>

        {/* 丝滑柔光棱脊高光 */}
        <linearGradient id={gGloss} x1="84" y1="32" x2="26" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.56" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter id={fBlur} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>

      {/* 1. 修长自然果蒂 */}
      <path d={stemPath} fill={`url(#${gStem})`} />
      <ellipse
        cx="91.5"
        cy="9.4"
        rx="2.2"
        ry="1.15"
        transform="rotate(24 91.5 9.4)"
        fill="#3E2812"
      />

      {/* 2. 主体丰润金黄底座 */}
      <path d={bodyPath} fill={`url(#${gMain})`} />

      {/* 3. 下侧暖琥珀背光棱面 */}
      <path
        d="M 91.5 23.5 C 96.5 32.5, 102.5 52, 95 72.5 C 87.2 93.8, 66.5 107.8, 41.2 106.8 C 28 106.2, 17 101, 11 94.2 C 33 102.4, 62.5 99.6, 80.2 83.2 C 94.4 70, 96.6 46.8, 90.2 25.5 Z"
        fill={`url(#${gShade})`}
      />

      {/* 4. 上侧奶油亮金受光棱面 */}
      <path
        d="M 83.2 26.2 C 80.5 43.2, 71.8 59.6, 57.6 70.6 C 43.8 81.2, 26.8 86.2, 12.4 88.8 C 10.6 89.2, 10.2 91.2, 11.4 92.4 C 31.5 90.8, 52.8 83.6, 68.4 70.2 C 82.4 58.2, 88.2 41.6, 88.2 24.4 C 86.8 21.8, 83.8 22.8, 83.2 26.2 Z"
        fill={`url(#${gTop})`}
      />

      {/* 5. 果颈微青鲜活衔接 */}
      <path
        d="M 83.2 26.2 C 82.4 30.2, 81.2 34.4, 79.4 38.4 C 83.8 39.2, 89 37.8, 92.6 34.4 C 92.4 30.4, 92 26.4, 91.5 23.5 C 89.6 21.2, 84.4 21.4, 83.2 26.2 Z"
        fill={`url(#${gNeck})`}
      />

      {/* 6. 棚拍棱脊柔和主高光 */}
      <path
        d="M 84.8 34 C 80.6 50.5, 70.6 66.8, 54.4 78.6 C 42.4 87.2, 29.5 90.8, 20.5 91.8"
        stroke={`url(#${gGloss})`}
        strokeWidth="4.2"
        strokeLinecap="round"
        filter={`url(#${fBlur})`}
      />

      {/* 7. 细锐镜面反射高光 */}
      <path
        d="M 80.2 44.5 C 74.6 57, 65.2 68.6, 52.4 77.2"
        stroke="rgba(255, 255, 255, 0.74)"
        strokeWidth="1.65"
        strokeLinecap="round"
      />

      {/* 8. 底部暖光环境反射弧 */}
      <path
        d="M 89.8 75.5 C 80.6 93.4, 60.5 103.8, 37.8 103.2"
        stroke={`url(#${gBounce})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        filter={`url(#${fBlur})`}
      />

      {/* 9. 精致小巧微棕果尾 */}
      <path
        d="M 11.4 89.4 C 9.4 90.1, 9.2 92.6, 10.8 94.1 C 12 95.1, 13.4 94.8, 13.5 93.4 C 13.6 91.8, 12.8 90.2, 12.2 89.6 C 11.9 89.3, 11.6 89.3, 11.4 89.4 Z"
        fill="#53371B"
      />
    </svg>
  );
}

/** 英雄卡雕塑大香蕉组合：去掉生硬圆圈光球，改用极柔和漫射日光 + 悬浮柔影 */
export function BigBananaHeroArt({ className }: { className?: string }) {
  return (
    <div className={cx('si-banana-hero-art', className)} aria-hidden="true">
      <div className="si-banana-glow" />
      <div className="si-banana-shadow" />
      <BigBananaMark size={156} floating className="si-banana-hero-svg" />
    </div>
  );
}

/** 庆祝瞬间星芒点缀 */
export function BigBananaSpark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 2L14.3 9.2L21.5 11.5L14.3 13.8L12 21L9.7 13.8L2.5 11.5L9.7 9.2L12 2Z"
        fill="currentColor"
      />
    </svg>
  );
}
