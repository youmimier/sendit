import { useId, type ReactNode } from 'react';
import { cx } from './cx';

export interface MascotProps {
  size?: number;
  className?: string;
  floating?: boolean;
}

/**
 * 1. 主角：攀岩小猴 (ClimberBanana —— 保留导出名兼容全站引用)
 * 灵动焦糖小岩猴 + 圆圆大耳与卷尾 + 潮流橙色攀岩头盔 + 蓝金攀岩鞋 + 白色粉袋 + 手抓绿岩点！
 */
export function ClimberBanana({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `cm-f-${uid}`;
  const gFace = `cm-fc-${uid}`;
  const gHel = `cm-h-${uid}`;
  const gShoe = `cm-s-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      className={cx('si-mascot', floating && 'si-banana-float', className)}
    >
      <defs>
        <linearGradient id={gFur} x1="56" y1="30" x2="132" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D68238" />
          <stop offset="52%" stopColor="#AE5C22" />
          <stop offset="100%" stopColor="#843F13" />
        </linearGradient>
        <linearGradient id={gFace} x1="66" y1="54" x2="114" y2="136" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0D6" />
          <stop offset="100%" stopColor="#F8D29C" />
        </linearGradient>
        <linearGradient id={gHel} x1="60" y1="18" x2="122" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8242" />
          <stop offset="100%" stopColor="#E64810" />
        </linearGradient>
        <linearGradient id={gShoe} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      {/* 背景轻巧攀岩岩点 */}
      <path d="M142 36c6-5 15-2 17 5 2 8-4 14-12 14-7 0-11-14-5-19Z" fill="#007AFF" opacity="0.18" />
      <circle cx="150" cy="44" r="2.2" fill="#007AFF" opacity="0.42" />
      <path d="M148 122c5-4 13-1 14 6 1 6-5 11-12 9-6-1-7-11-2-15Z" fill="#FF621F" opacity="0.20" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="46" ry="7.5" fill="rgba(27,25,23,0.13)" />

      {/* 灵动卷卷猴尾巴（向右上方优雅扬起） */}
      <path
        d="M116 124 C144 126, 158 106, 152 90 C148 80, 134 80, 134 90 C134 96, 141 97, 143 93"
        stroke="#1B1917"
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M116 124 C144 126, 158 106, 152 90 C148 80, 134 80, 134 90 C134 96, 141 97, 143 93"
        stroke={`url(#${gFur})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        fill="none"
      />

      {/* 左臂：高举抓绿色大岩点 */}
      <path d="M68 104 C48 94, 40 76, 36 58" stroke="#1B1917" strokeWidth="11" strokeLinecap="round" />
      <path d="M68 104 C48 94, 40 76, 36 58" stroke={`url(#${gFur})`} strokeWidth="5.4" strokeLinecap="round" />
      <path d="M20 55c-2-7 5-14 14-13 8 1 13 7 11 13-2 7-22 7-25 0Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.8" />
      <circle cx="32" cy="51" r="2.2" fill="#FFFFFF" opacity="0.72" />
      <circle cx="37" cy="58" r="7.5" fill={`url(#${gFace})`} stroke="#1B1917" strokeWidth="3" />

      {/* 右臂：活力上扬打招呼 */}
      <path d="M114 104 C132 96, 144 82, 148 66" stroke="#1B1917" strokeWidth="11" strokeLinecap="round" />
      <path d="M114 104 C132 96, 144 82, 148 66" stroke={`url(#${gFur})`} strokeWidth="5.4" strokeLinecap="round" />
      <circle cx="149" cy="64" r="7.5" fill={`url(#${gFace})`} stroke="#1B1917" strokeWidth="3" />

      {/* 双腿 + 蓝金攀岩鞋 */}
      <path d="M77 135 C72 143, 68 148, 64 152" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M77 135 C72 143, 68 148, 64 152" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <g transform="translate(42, 145) rotate(-8)">
        <path d="M4 12 C4 5, 14 2, 26 4 L32 10 C33 14, 28 17, 18 17 L6 16 C3 16, 3 13, 4 12Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M4 13 L29 14" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" />
        <path d="M13 6 L21 6" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <path d="M105 135 C110 143, 114 148, 118 152" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M105 135 C110 143, 114 148, 118 152" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <g transform="translate(106, 144) rotate(10)">
        <path d="M3 10 L9 4 C21 2, 31 5, 31 12 C32 13, 32 16, 29 16 L17 17 C7 17, 2 14, 3 10Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M6 14 L31 13" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" />
        <path d="M15 6 L23 6" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* 小猴身体 + 浅奶油肚皮 */}
      <ellipse cx="91" cy="118" rx="28" ry="26" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="91" cy="121" rx="17" ry="17" fill={`url(#${gFace})`} />

      {/* 攀岩腰带 + 白色粉袋 */}
      <path d="M65 123 Q91 132 117 123" stroke="#1B1917" strokeWidth="3.6" strokeLinecap="round" />
      <g transform="translate(107, 116) rotate(12)">
        <rect x="0" y="0" width="17" height="19" rx="6" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.8" />
        <path d="M2 6 H15" stroke="#FF621F" strokeWidth="3" />
        <circle cx="8.5" cy="13" r="2.1" fill="#FFD200" />
      </g>

      {/* 圆润大猴耳（左右） */}
      <circle cx="52" cy="68" r="13.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="53" cy="68" r="7.2" fill={`url(#${gFace})`} />
      <circle cx="130" cy="68" r="13.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="129" cy="68" r="7.2" fill={`url(#${gFace})`} />

      {/* 小猴头部轮廓 */}
      <ellipse cx="91" cy="69" rx="37" ry="33" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />

      {/* 猴子经典心形浅奶油脸盘 */}
      <path
        d="M91 56 C83 49, 64 52, 62 68 C60 80, 68 95, 91 96 C114 95, 122 80, 120 68 C118 52, 99 49, 91 56 Z"
        fill={`url(#${gFace})`}
      />

      {/* 元气大眼 + 腮红 + 小鼻点 + 开心笑 */}
      <circle cx="78" cy="70" r="4.9" fill="#1B1917" />
      <circle cx="76.5" cy="68.3" r="1.7" fill="#FFFFFF" />
      <circle cx="104" cy="70" r="4.9" fill="#1B1917" />
      <circle cx="102.5" cy="68.3" r="1.7" fill="#FFFFFF" />
      <ellipse cx="69" cy="78" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.54" />
      <ellipse cx="113" cy="78" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.54" />
      <ellipse cx="91" cy="77" rx="3" ry="1.9" fill="#6B3410" />
      <path d="M81 83 Q91 92 101 83" stroke="#1B1917" strokeWidth="3.2" strokeLinecap="round" fill="none" />

      {/* 潮流橙色攀岩头盔 */}
      <g transform="translate(91, 42) rotate(-2)">
        <path
          d="M-32 6 C-31 -14, -14 -24, 0 -24 C15 -24, 31 -14, 32 6 C14 1, -14 1, -32 6 Z"
          fill={`url(#${gHel})`}
          stroke="#1B1917"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path d="M-18 -13 C-8 -18, 6 -18, 16 -14" stroke="rgba(255,255,255,0.68)" strokeWidth="3.2" strokeLinecap="round" />
        <rect x="-12" y="-7" width="10" height="4.5" rx="2.2" fill="#1B1917" opacity="0.22" />
        <rect x="3" y="-7" width="10" height="4.5" rx="2.2" fill="#1B1917" opacity="0.22" />
      </g>
    </svg>
  );
}

/**
 * 2. 成就形象：岩壁猴王战士 (WarriorBanana —— 保留导出名兼容全站引用)
 * 燃系小猴王 + 飘扬橙红披风 + 闪电头带 + 迷你金冠 + 胸前闪电徽章！
 */
export function WarriorBanana({ size = 136, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `wm-f-${uid}`;
  const gFace = `wm-fc-${uid}`;
  const gCape = `wm-c-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      className={cx('si-mascot', floating && 'si-banana-float', className)}
    >
      <defs>
        <linearGradient id={gFur} x1="56" y1="30" x2="132" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D68238" />
          <stop offset="52%" stopColor="#AC5A20" />
          <stop offset="100%" stopColor="#813D12" />
        </linearGradient>
        <linearGradient id={gFace} x1="66" y1="54" x2="114" y2="136" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0D6" />
          <stop offset="100%" stopColor="#F8D29C" />
        </linearGradient>
        <linearGradient id={gCape} x1="26" y1="74" x2="156" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF722E" />
          <stop offset="100%" stopColor="#D93800" />
        </linearGradient>
      </defs>

      {/* 荣誉星芒 */}
      <path d="M25 40 L28 48 L36 51 L28 54 L25 62 L22 54 L14 51 L22 48 Z" fill="#FFD200" />
      <path d="M155 32 L157.5 38.5 L164 41 L157.5 43.5 L155 50 L152.5 43.5 L146 41 L152.5 38.5 Z" fill="#FF621F" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="48" ry="8" fill="rgba(27,25,23,0.14)" />

      {/* 飘扬超人披风 */}
      <path
        d="M66 94 C40 100, 24 118, 20 140 C48 144, 72 140, 92 134 C118 142, 144 140, 160 128 C152 108, 134 96, 114 92 Z"
        fill={`url(#${gCape})`}
        stroke="#1B1917"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />

      {/* 霸气卷尾 */}
      <path
        d="M116 126 C144 128, 159 108, 152 92 C148 82, 136 84, 136 92"
        stroke="#1B1917"
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M116 126 C144 128, 159 108, 152 92 C148 82, 136 84, 136 92"
        stroke={`url(#${gFur})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        fill="none"
      />

      {/* 左臂高举闪电冲锋 */}
      <path d="M68 106 C48 96, 40 76, 38 58" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M68 106 C48 96, 40 76, 38 58" stroke={`url(#${gFur})`} strokeWidth="5.2" strokeLinecap="round" />
      <circle cx="38" cy="56" r="7.8" fill={`url(#${gFace})`} stroke="#1B1917" strokeWidth="3" />
      <path d="M40 24 L31 39 H38.5 L36.5 49 L48 34 H40.5 L42.5 24 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.2" strokeLinejoin="round" />

      {/* 右臂叉腰 */}
      <path d="M114 108 C134 112, 134 128, 116 130" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" fill="none" />
      <path d="M114 108 C134 112, 134 128, 116 130" stroke={`url(#${gFur})`} strokeWidth="5.2" strokeLinecap="round" fill="none" />

      {/* 双腿与酷黑战靴 */}
      <path d="M77 136 L71 153 M105 136 L111 153" stroke="#1B1917" strokeWidth="8.5" strokeLinecap="round" />
      <rect x="55" y="148" width="24" height="11" rx="5.5" fill="#1B1917" />
      <rect x="103" y="148" width="24" height="11" rx="5.5" fill="#1B1917" />

      {/* 身体 + 奶油胸腹 + 闪电星徽 */}
      <ellipse cx="91" cy="120" rx="28" ry="25" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="91" cy="122" rx="17" ry="16" fill={`url(#${gFace})`} />
      <circle cx="91" cy="121" r="10.5" fill="#1B1917" />
      <path d="M92 114 L87 121.5 H91.5 L90 128 L96 120.5 H91.5 L92 114 Z" fill="#FFD200" />

      {/* 圆润猴耳 */}
      <circle cx="52" cy="69" r="13.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="53" cy="69" r="7.2" fill={`url(#${gFace})`} />
      <circle cx="130" cy="69" r="13.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="129" cy="69" r="7.2" fill={`url(#${gFace})`} />

      {/* 猴王头部 */}
      <ellipse cx="91" cy="70" rx="37" ry="33" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path
        d="M91 58 C83 51, 64 54, 62 69 C60 81, 68 96, 91 97 C114 96, 122 81, 120 69 C118 54, 99 51, 91 58 Z"
        fill={`url(#${gFace})`}
      />

      {/* 战神迷你金冠 */}
      <path d="M74 40 L78 24 L87 32 L91 19 L96 32 L105 24 L108 40 Z" fill="#FFD200" stroke="#1B1917" strokeWidth="2.8" strokeLinejoin="round" />

      {/* 热血闪电头带 */}
      <path d="M56 53 Q91 45 126 53 L127 62 Q91 54 55 62 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M126 55 C140 53, 150 58, 156 66 C146 68, 136 66, 126 62 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="91" cy="54" r="6.5" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.3" />
      <path d="M92 49.5 L88.5 54.5 H91.5 L90.5 58.5 L94.5 53.5 H91.5 L92 49.5 Z" fill="#FF621F" />

      {/* 自信战神表情 */}
      <path d="M72 67 L83 70 M110 67 L99 70" stroke="#1B1917" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="78" cy="75" r="4.5" fill="#1B1917" />
      <circle cx="76.8" cy="73.5" r="1.5" fill="#FFFFFF" />
      <circle cx="104" cy="75" r="4.5" fill="#1B1917" />
      <circle cx="102.8" cy="73.5" r="1.5" fill="#FFFFFF" />
      <ellipse cx="91" cy="80" rx="2.8" ry="1.8" fill="#6B3410" />
      <path d="M81 86 Q91 95 101 86 Z" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 3. 新手形象：萌新小岩猴 (BabyBanana —— 保留导出名兼容全站引用)
 * 奶萌小猴宝宝，头顶翘起一撮呆毛，亮晶晶好奇大眼仰望绿色起步岩点！
 */
export function BabyBanana({ size = 124, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `bm-f-${uid}`;
  const gFace = `bm-fc-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      className={cx('si-mascot', floating && 'si-banana-float', className)}
    >
      <defs>
        <linearGradient id={gFur} x1="48" y1="36" x2="116" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC8A3E" />
          <stop offset="58%" stopColor="#B56327" />
          <stop offset="100%" stopColor="#8E4516" />
        </linearGradient>
        <linearGradient id={gFace} x1="56" y1="56" x2="104" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2DA" />
          <stop offset="100%" stopColor="#F9D5A2" />
        </linearGradient>
      </defs>

      {/* 上方绿色新手起步岩点 + 小问号星芒 */}
      <path d="M110 24c-4-7 4-14 14-12 9 2 14 9 11 16-3 7-21 3-25-4Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.6" />
      <circle cx="122" cy="20" r="2.2" fill="#FFFFFF" opacity="0.72" />
      <path d="M30 42 L32.5 48 L38.5 50.5 L32.5 53 L30 59 L27.5 53 L21.5 50.5 L27.5 48 Z" fill="#FFD200" />

      {/* 地面柔影 */}
      <ellipse cx="80" cy="142" rx="38" ry="6.5" fill="rgba(27,25,23,0.12)" />

      {/* 软萌小卷尾 */}
      <path
        d="M104 120 C124 120, 134 106, 128 96 C124 90, 115 92, 117 98"
        stroke="#1B1917"
        strokeWidth="8.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M104 120 C124 120, 134 106, 128 96 C124 90, 115 92, 117 98"
        stroke={`url(#${gFur})`}
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* 胖萌坐姿身体 + 奶油肚兜 */}
      <ellipse cx="80" cy="114" rx="25" ry="22" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <ellipse cx="80" cy="117" rx="15" ry="14" fill={`url(#${gFace})`} />

      {/* 小手好奇向上伸 */}
      <path d="M98 102 C110 92, 116 82, 118 72" stroke="#1B1917" strokeWidth="9" strokeLinecap="round" />
      <path d="M98 102 C110 92, 116 82, 118 72" stroke={`url(#${gFur})`} strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="119" cy="70" r="6.5" fill={`url(#${gFace})`} stroke="#1B1917" strokeWidth="2.8" />

      <path d="M60 108 C50 112, 46 120, 50 126" stroke="#1B1917" strokeWidth="9" strokeLinecap="round" />
      <path d="M60 108 C50 112, 46 120, 50 126" stroke={`url(#${gFur})`} strokeWidth="4.4" strokeLinecap="round" />

      {/* 迷你蓝小鞋 */}
      <ellipse cx="66" cy="136" rx="11" ry="6.5" fill="#2563EB" stroke="#1B1917" strokeWidth="2.8" />
      <ellipse cx="94" cy="136" rx="11" ry="6.5" fill="#2563EB" stroke="#1B1917" strokeWidth="2.8" />

      {/* 大圆猴耳 */}
      <circle cx="44" cy="68" r="13" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />
      <circle cx="45" cy="68" r="7" fill={`url(#${gFace})`} />
      <circle cx="116" cy="68" r="13" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />
      <circle cx="115" cy="68" r="7" fill={`url(#${gFace})`} />

      {/* 头顶可爱小呆毛 */}
      <path d="M77 38 C76 26, 86 24, 88 32 C92 27, 98 32, 92 39" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* 圆滚滚宝宝头 */}
      <ellipse cx="80" cy="69" rx="34" ry="30" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <path
        d="M80 57 C72 51, 55 54, 54 68 C52 79, 60 93, 80 94 C100 93, 108 79, 106 68 C105 54, 88 51, 80 57 Z"
        fill={`url(#${gFace})`}
      />

      {/* 亮晶晶大眼睛（好奇微仰） */}
      <circle cx="68" cy="69" r="5.4" fill="#1B1917" />
      <circle cx="69.6" cy="67" r="2" fill="#FFFFFF" />
      <circle cx="92" cy="69" r="5.4" fill="#1B1917" />
      <circle cx="93.6" cy="67" r="2" fill="#FFFFFF" />
      <ellipse cx="59" cy="77" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.58" />
      <ellipse cx="101" cy="77" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.58" />
      <ellipse cx="80" cy="76" rx="2.6" ry="1.6" fill="#6B3410" />
      <path d="M74 82 Q80 88 86 82" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 4. 社交形象：岩猴搭子双人组 (BuddyBananas —— 保留导出名兼容全站引用)
 * 两只戴着反戴蓝帽和绿运动头带的活力小岩猴击掌欢呼！
 */
export function BuddyBananas({ size = 148, className }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur1 = `bm1-${uid}`;
  const gFur2 = `bm2-${uid}`;
  const gFace = `bmf-${uid}`;

  return (
    <svg
      width={size}
      height={size * 0.78}
      viewBox="0 0 210 164"
      fill="none"
      aria-hidden="true"
      className={cx('si-mascot', className)}
    >
      <defs>
        <linearGradient id={gFur1} x1="28" y1="32" x2="92" y2="142" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D68238" />
          <stop offset="100%" stopColor="#944816" />
        </linearGradient>
        <linearGradient id={gFur2} x1="118" y1="32" x2="182" y2="142" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C9732B" />
          <stop offset="100%" stopColor="#7E3B10" />
        </linearGradient>
        <linearGradient id={gFace} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF0D6" />
          <stop offset="100%" stopColor="#F8D29C" />
        </linearGradient>
      </defs>

      {/* 地面柔影 */}
      <ellipse cx="64" cy="148" rx="34" ry="6" fill="rgba(27,25,23,0.12)" />
      <ellipse cx="146" cy="148" rx="34" ry="6" fill="rgba(27,25,23,0.12)" />

      {/* 击掌火花 */}
      <path d="M105 34 L108 42 L116 45 L108 48 L105 56 L102 48 L94 45 L102 42 Z" fill="#FF621F" />
      <circle cx="105" cy="24" r="3.4" fill="#FFD200" />
      <circle cx="90" cy="30" r="2.6" fill="#14A85D" />
      <circle cx="120" cy="30" r="2.6" fill="#007AFF" />

      {/* 击掌手臂 */}
      <path d="M78 102 C88 86, 96 72, 101 60" stroke="#1B1917" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M78 102 C88 86, 96 72, 101 60" stroke={`url(#${gFur1})`} strokeWidth="4.6" strokeLinecap="round" />
      <path d="M132 102 C122 86, 114 72, 109 60" stroke="#1B1917" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M132 102 C122 86, 114 72, 109 60" stroke={`url(#${gFur2})`} strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="105" cy="59" r="7.5" fill={`url(#${gFace})`} stroke="#1B1917" strokeWidth="3" />

      {/* 左搭子小猴（蓝反戴鸭舌帽） */}
      <path d="M44 122 C24 122, 16 106, 22 96" stroke="#1B1917" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M44 122 C24 122, 16 106, 22 96" stroke={`url(#${gFur1})`} strokeWidth="3.8" strokeLinecap="round" fill="none" />
      <path d="M54 134 L50 146 M72 134 L76 146" stroke="#1B1917" strokeWidth="6.5" strokeLinecap="round" />
      <ellipse cx="63" cy="117" rx="22" ry="20" fill={`url(#${gFur1})`} stroke="#1B1917" strokeWidth="3.2" />
      <ellipse cx="63" cy="119" rx="13" ry="12" fill={`url(#${gFace})`} />
      <circle cx="34" cy="74" r="10.5" fill={`url(#${gFur1})`} stroke="#1B1917" strokeWidth="3" />
      <circle cx="35" cy="74" r="5.5" fill={`url(#${gFace})`} />
      <circle cx="92" cy="74" r="10.5" fill={`url(#${gFur1})`} stroke="#1B1917" strokeWidth="3" />
      <circle cx="91" cy="74" r="5.5" fill={`url(#${gFace})`} />
      <ellipse cx="63" cy="75" rx="28" ry="25" fill={`url(#${gFur1})`} stroke="#1B1917" strokeWidth="3.2" />
      <path d="M63 66 C56 61, 42 63, 41 75 C40 84, 47 95, 63 96 C79 95, 86 84, 85 75 C84 63, 70 61, 63 66 Z" fill={`url(#${gFace})`} />
      {/* 蓝色反戴帽 */}
      <path d="M39 58 C42 41, 82 41, 86 58 Z" fill="#007AFF" stroke="#1B1917" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M27 57 L43 56" stroke="#007AFF" strokeWidth="6" strokeLinecap="round" />
      <path d="M27 57 L43 56" stroke="#1B1917" strokeWidth="2.5" strokeLinecap="round" />
      {/* 开心弯弯眼 */}
      <path d="M51 76 Q55 72 59 76 M68 76 Q72 72 76 76" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M56 84 Q63 91 70 84" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />

      {/* 右搭子小猴（绿运动头带） */}
      <path d="M166 122 C186 122, 194 106, 188 96" stroke="#1B1917" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M166 122 C186 122, 194 106, 188 96" stroke={`url(#${gFur2})`} strokeWidth="3.8" strokeLinecap="round" fill="none" />
      <path d="M138 134 L134 146 M156 134 L160 146" stroke="#1B1917" strokeWidth="6.5" strokeLinecap="round" />
      <ellipse cx="147" cy="117" rx="22" ry="20" fill={`url(#${gFur2})`} stroke="#1B1917" strokeWidth="3.2" />
      <ellipse cx="147" cy="119" rx="13" ry="12" fill={`url(#${gFace})`} />
      <circle cx="118" cy="74" r="10.5" fill={`url(#${gFur2})`} stroke="#1B1917" strokeWidth="3" />
      <circle cx="119" cy="74" r="5.5" fill={`url(#${gFace})`} />
      <circle cx="176" cy="74" r="10.5" fill={`url(#${gFur2})`} stroke="#1B1917" strokeWidth="3" />
      <circle cx="175" cy="74" r="5.5" fill={`url(#${gFace})`} />
      <ellipse cx="147" cy="75" rx="28" ry="25" fill={`url(#${gFur2})`} stroke="#1B1917" strokeWidth="3.2" />
      <path d="M147 66 C140 61, 126 63, 125 75 C124 84, 131 95, 147 96 C163 95, 170 84, 169 75 C168 63, 154 61, 147 66 Z" fill={`url(#${gFace})`} />
      {/* 绿色运动头带 */}
      <path d="M121 60 Q147 54 173 60 L174 67 Q147 61 120 67 Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.5" />
      {/* 元气眼睛 + 笑 */}
      <circle cx="138" cy="76" r="3.8" fill="#1B1917" />
      <circle cx="137" cy="74.8" r="1.3" fill="#FFFFFF" />
      <circle cx="156" cy="76" r="3.8" fill="#1B1917" />
      <circle cx="155" cy="74.8" r="1.3" fill="#FFFFFF" />
      <path d="M140 84 Q147 91 154 84" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 固定品牌 Logo：原创萌兽图标 + 蕉跃中文名 + SEND IT. 英文标
 */
export interface BananaClimbLogoProps {
  size?: 'sm' | 'md' | 'lg';
  kicker?: string;
  className?: string;
  onDark?: boolean;
  /** 可选自定义左侧吉祥物图标（如首页随所选运动切换动物） */
  icon?: ReactNode;
}

export function BananaClimbLogo({ size = 'md', kicker, className, onDark, icon }: BananaClimbLogoProps) {
  const iconPx = size === 'sm' ? 32 : size === 'lg' ? 48 : 38;
  return (
    <div
      className={cx('si-brand-logo', className)}
      data-size={size}
      data-dark={onDark ? 'true' : undefined}
    >
      <span className="si-brand-badge" aria-hidden="true">
        {icon ?? <ClimberBanana size={iconPx} />}
      </span>
      <span className="si-brand-copy">
        <span className="si-brand-row">
          <span className="si-brand-cn">蕉跃</span>
          <span className="si-brand-en">SEND IT.</span>
        </span>
        {kicker && <span className="si-brand-kicker">{kicker}</span>}
      </span>
    </div>
  );
}
