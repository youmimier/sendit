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
 * 精雕「大香蕉」超级符号：
 * 参考香蕉攀岩地标雕塑的饱满弯弧与苹果立体高光质感，无廉价简笔画感。
 */
export function BigBananaMark({ size = 40, className, floating, subtle }: BananaArtProps) {
  const uid = useId().replace(/:/g, '');
  const gBody = `bn-body-${uid}`;
  const gRim = `bn-rim-${uid}`;
  const gStem = `bn-stem-${uid}`;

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
        <linearGradient id={gBody} x1="22" y1="18" x2="96" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={subtle ? 'rgba(255,255,255,0.52)' : '#FFF066'} />
          <stop offset="48%" stopColor={subtle ? 'rgba(255,255,255,0.28)' : '#FFD200'} />
          <stop offset="100%" stopColor={subtle ? 'rgba(255,255,255,0.12)' : '#F2A900'} />
        </linearGradient>
        <linearGradient id={gRim} x1="28" y1="24" x2="86" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="60%" stopColor="rgba(255,255,255,0.18)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <linearGradient id={gStem} x1="78" y1="10" x2="92" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={subtle ? 'rgba(27,25,23,0.14)' : '#5C4326'} />
          <stop offset="100%" stopColor={subtle ? 'rgba(27,25,23,0.06)' : '#2E2114'} />
        </linearGradient>
      </defs>

      {/* 顶部香蕉蒂 */}
      <path
        d="M84 14C87.2 13.6 90.2 16.2 89.6 19.6L87.8 27.2C87.2 29.8 83.4 30.8 81.2 29.1L78.4 26.8C76.5 25.2 76.8 22.1 78.6 19.5L81.4 15.6C82.1 14.7 83 14.1 84 14Z"
        fill={`url(#${gStem})`}
      />

      {/* 大香蕉雕塑主体弧线 */}
      <path
        d="M85.5 25.5C96.8 41.2 99.6 64.5 88.2 83.8C76.2 104 49.4 112.4 26.8 103.5C19.6 100.7 16.5 92.4 21.8 87.2C24.5 84.5 28.6 84.4 32.4 85.4C47.8 89.5 64.8 82.8 72.5 68.4C79.6 55.2 78.1 39.2 74.2 30.2C72.7 26.8 75.1 22.8 78.8 22.4C81.6 22.1 83.9 23.3 85.5 25.5Z"
        fill={`url(#${gBody})`}
      />

      {/* 雕塑感高光脊线 */}
      {!subtle && (
        <path
          d="M81.5 31.8C89.2 45.6 90.4 64.2 80.8 79.4C71.5 94.1 52.8 101.6 34.4 97.6"
          stroke={`url(#${gRim})`}
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      )}

      {/* 尾端深棕尖点 */}
      <circle
        cx="21.2"
        cy="95.4"
        r="3.2"
        fill={subtle ? 'rgba(27,25,23,0.12)' : '#3E2B16'}
      />
    </svg>
  );
}

/** 英雄卡背景超大雕塑香蕉光晕组合 */
export function BigBananaHeroArt({ className }: { className?: string }) {
  return (
    <div className={cx('si-banana-hero-art', className)} aria-hidden="true">
      <div className="si-banana-glow" />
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
