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
 * 精雕 3D 三棱面「大香蕉」超级符号：
 * 饱满自然弧度 + 真实香蕉三棱立体受光面（顶高光面 / 饱满主面 / 暖琥珀底面）
 * + 果蒂青绿过渡到深棕木梗 + 一体化收尖果尾，告别生硬弯月感。
 */
export function BigBananaMark({ size = 40, className, floating, subtle }: BananaArtProps) {
  const uid = useId().replace(/:/g, '');
  const gMain = `bn-main-${uid}`;
  const gTop = `bn-top-${uid}`;
  const gShade = `bn-shade-${uid}`;
  const gCollar = `bn-collar-${uid}`;
  const gStem = `bn-stem-${uid}`;
  const gGloss = `bn-gloss-${uid}`;
  const fSoft = `bn-soft-${uid}`;

  // 完整饱满的大香蕉轮廓路径（右上果肩 → 饱满大腹 → 左下优雅收尖）
  const bodyPath =
    'M 88 26 ' +
    'C 103 44, 104 72, 86 92 ' +
    'C 68 111, 38 113, 15.5 96.5 ' +
    'C 12.2 94.1, 12.6 89.2, 16.4 87.8 ' +
    'C 38 80.5, 58 70.5, 69 52.5 ' +
    'C 76 41, 79 31.5, 81 24.5 ' +
    'C 82.8 22.8, 86.2 23.8, 88 26 Z';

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
        <path
          d="M 81.5 25 C 83.2 19, 85.4 13.5, 88 10.5 C 90.2 8.5, 94.5 10.2, 93.8 13.4 C 92.6 18.2, 90.2 22.5, 88.2 26.5 Z"
          fill="rgba(255, 255, 255, 0.24)"
        />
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
        {/* 主棱面：饱满香蕉攀岩熟金黄 */}
        <linearGradient id={gMain} x1="22" y1="26" x2="96" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF066" />
          <stop offset="44%" stopColor="#FFD414" />
          <stop offset="82%" stopColor="#FFB800" />
          <stop offset="100%" stopColor="#EFA000" />
        </linearGradient>

        {/* 上受光面：柔和阳光奶油金 */}
        <linearGradient id={gTop} x1="78" y1="26" x2="22" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF8A6" />
          <stop offset="52%" stopColor="#FFE548" />
          <stop offset="100%" stopColor="#FFD012" />
        </linearGradient>

        {/* 下背光面：暖琥珀雕塑立体阴影 + 底部微反光 */}
        <linearGradient id={gShade} x1="94" y1="38" x2="26" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5A600" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#DF8300" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#C96F00" stopOpacity="0.52" />
        </linearGradient>

        {/* 果颈自然青绿微过渡（像 Apple 🍌 一样鲜活自然） */}
        <linearGradient id={gCollar} x1="86" y1="22" x2="77" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94BA2B" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#C9DC38" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFE033" stopOpacity="0" />
        </linearGradient>

        {/* 木质果蒂 */}
        <linearGradient id={gStem} x1="91" y1="9" x2="82" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D4B28" />
          <stop offset="55%" stopColor="#8A6633" />
          <stop offset="100%" stopColor="#9AB834" />
        </linearGradient>

        {/* 丝滑棚拍镜面高光 */}
        <linearGradient id={gGloss} x1="82" y1="34" x2="32" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter id={fSoft} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="1.35" />
        </filter>
      </defs>

      {/* 1. 无缝生长的果蒂 */}
      <path
        d="M 80.8 25.4 C 82.8 18.8, 85.4 13.4, 88.4 10.6 C 90.4 8.8, 94.8 10.4, 94.2 13.8 C 93.2 18.6, 90.8 23.2, 88.2 27.2 C 86.2 28.4, 82.2 27.6, 80.8 25.4 Z"
        fill={`url(#${gStem})`}
      />
      {/* 果蒂斜切面高光盖 */}
      <ellipse
        cx="91.2"
        cy="11.8"
        rx="3.3"
        ry="1.7"
        transform="rotate(22 91.2 11.8)"
        fill="#4A3219"
      />

      {/* 2. 香蕉主体外轮廓（底层饱和金黄） */}
      <path d={bodyPath} fill={`url(#${gMain})`} />

      {/* 3. 下侧背光棱面（塑造饱满圆润 3D 体积） */}
      <path
        d="M 88 26 C 103 44, 104 72, 86 92 C 68 111, 38 113, 15.5 96.5 C 39 105.5, 65 101, 80.5 83.5 C 94.5 67.5, 95.5 45, 86.8 28 Z"
        fill={`url(#${gShade})`}
      />

      {/* 4. 上侧受光棱面（柔和奶油黄立体分面） */}
      <path
        d="M 81 24.5 C 79 31.5, 76 41, 69 52.5 C 58 70.5, 38 80.5, 16.4 87.8 C 14.5 88.5, 14 91.2, 15.8 92.6 C 41 88.8, 64 76.5, 76.5 57.5 C 83.2 47, 85.4 35.8, 84.8 26.2 C 83.8 24.4, 82 23.8, 81 24.5 Z"
        fill={`url(#${gTop})`}
      />

      {/* 5. 果颈青绿自然衔接 */}
      <path
        d="M 81 24.5 C 80 28.5, 78.6 33.2, 76.2 38.4 C 80.8 39.2, 86.4 37.2, 89.6 33.6 C 89.2 30.6, 88.8 27.6, 88 26 C 86.2 23.8, 82.8 22.8, 81 24.5 Z"
        fill={`url(#${gCollar})`}
      />

      {/* 6. 柔和棚拍棱脊高光带 */}
      <path
        d="M 80.2 35.5 C 76.5 48.5, 67.5 64, 52.5 75.5 C 42.5 83.2, 31.8 87.4, 24 89.5"
        stroke={`url(#${gGloss})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        filter={`url(#${fSoft})`}
      />

      {/* 7. 细锐二次高光点缀（苹果级玻璃/烤漆质感） */}
      <path
        d="M 76.8 43 C 71.5 54.5, 63 65.5, 51 74"
        stroke="rgba(255, 255, 255, 0.72)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />

      {/* 8. 底部自然收尖微棕花萼端 */}
      <path
        d="M 16.2 88.2 C 12.6 89.6, 12.2 94.1, 15.5 96.5 C 17.6 98, 19.4 97.6, 19.6 95.8 C 19.7 93.4, 18.6 90.5, 17.6 88.6 C 17.2 88.1, 16.7 88, 16.2 88.2 Z"
        fill="#5A3D20"
      />

      {/* 9. 极细外轮廓白金微边，让香蕉在纯黄英雄卡上依然立体通透 */}
      <path
        d={bodyPath}
        stroke="rgba(255, 255, 255, 0.42)"
        strokeWidth="1.1"
      />
    </svg>
  );
}

/** 英雄卡雕塑大香蕉组合：带温润瓷白柔光托盘与悬浮投影，在黄色卡面上也立体出挑 */
export function BigBananaHeroArt({ className }: { className?: string }) {
  return (
    <div className={cx('si-banana-hero-art', className)} aria-hidden="true">
      <div className="si-banana-glow" />
      <div className="si-banana-shadow" />
      <BigBananaMark size={142} floating className="si-banana-hero-svg" />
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
