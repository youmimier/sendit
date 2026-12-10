import { useId } from 'react';
import { cx } from './cx';

export interface MascotProps {
  size?: number;
  className?: string;
  floating?: boolean;
}

/**
 * 1. 主角：攀岩大香蕉 (ClimberBanana)
 * 辨识度拉满的真实弯弧大香蕉身形 + 潮流橙色攀岩头盔 + 蓝金攀岩鞋 + 白色粉袋 + 手抓绿岩点！
 */
export function ClimberBanana({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gBody = `cb-b-${uid}`;
  const gHel = `cb-h-${uid}`;
  const gShoe = `cb-s-${uid}`;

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
        <linearGradient id={gBody} x1="42" y1="28" x2="144" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF275" />
          <stop offset="50%" stopColor="#FFD200" />
          <stop offset="100%" stopColor="#F2A400" />
        </linearGradient>
        <linearGradient id={gHel} x1="68" y1="18" x2="128" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7B38" />
          <stop offset="100%" stopColor="#E64810" />
        </linearGradient>
        <linearGradient id={gShoe} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      {/* 背景轻巧攀岩岩点与小星芒 */}
      <path d="M142 38c6-5 15-2 17 5 2 8-4 14-12 14-7 0-11-14-5-19Z" fill="#007AFF" opacity="0.20" />
      <circle cx="150" cy="46" r="2.2" fill="#007AFF" opacity="0.45" />
      <path d="M148 120c5-4 13-1 14 6 1 6-5 11-12 9-6-1-7-11-2-15Z" fill="#FF621F" opacity="0.22" />

      {/* 地面柔影 */}
      <ellipse cx="88" cy="160" rx="48" ry="8" fill="rgba(27,25,23,0.13)" />

      {/* 左手：高举抓绿色大岩点 */}
      <path d="M92 86 C64 86, 46 74, 38 60" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <circle cx="38" cy="58" r="8" fill="#FFD200" stroke="#1B1917" strokeWidth="3.2" />
      <path d="M22 57c-2-7 5-14 14-13 8 1 12 7 11 13-2 7-22 7-25 0Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.8" />
      <circle cx="34" cy="53" r="2.2" fill="#FFFFFF" opacity="0.72" />

      {/* 右手：活力上扬打招呼 */}
      <path d="M126 94 C142 92, 152 82, 156 68" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <circle cx="157" cy="66" r="7.5" fill="#FFD200" stroke="#1B1917" strokeWidth="3.2" />

      {/* 双腿 + 蓝金潮酷攀岩鞋 */}
      <path d="M72 135 C66 144, 62 149, 58 152" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(36, 145) rotate(-8)">
        <path d="M4 12 C4 5, 14 2, 26 4 L32 10 C33 14, 28 17, 18 17 L6 16 C3 16, 3 13, 4 12Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M4 13 L29 14" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" />
        <path d="M13 6 L21 6" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <path d="M104 134 C110 144, 114 149, 118 152" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(106, 143) rotate(12)">
        <path d="M3 10 L9 4 C21 2, 31 5, 31 12 C32 13, 32 16, 29 16 L17 17 C7 17, 2 14, 3 10Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M6 14 L31 13" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" />
        <path d="M15 6 L23 6" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* 辨识度极高的真实弯弧大香蕉身形（左凹弧 + 右丰满外弯弧 + 左下自然香蕉尾尖！） */}
      <path
        d="M110 38 C132 54, 138 92, 120 120 C102 146, 62 150, 32 132 C26 128, 28 119, 36 118 C58 115, 76 104, 84 84 C91 66, 92 48, 92 38 C98 34, 106 35, 110 38 Z"
        fill={`url(#${gBody})`}
        stroke="#1B1917"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* 香蕉经典三棱高光弧 */}
      <path
        d="M99 56 C96 76, 86 98, 66 113 C56 120, 46 123, 39 124"
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="4.8"
        strokeLinecap="round"
      />
      {/* 香蕉下外弧暖琥珀立体阴影 */}
      <path
        d="M124 68 C130 92, 122 118, 102 132 C84 144, 62 144, 44 136"
        stroke="rgba(218,124,0,0.34)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* 左下精致小香蕉尾尖 */}
      <path d="M34 119 C27 120, 26 128, 32 132 C35 133, 37 130, 36 126 C35 123, 35 120, 34 119 Z" fill="#5A3D20" />

      {/* 攀岩腰带 + 白色粉袋 */}
      <path d="M62 114 Q94 126 125 111" stroke="#1B1917" strokeWidth="3.6" strokeLinecap="round" />
      <g transform="translate(111, 108) rotate(14)">
        <rect x="0" y="0" width="17" height="19" rx="6" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.8" />
        <path d="M2 6 H15" stroke="#FF621F" strokeWidth="3" />
        <circle cx="8.5" cy="13" r="2.1" fill="#FFD200" />
      </g>

      {/* 表情：长在饱满香蕉腹侧，元气大眼 + 腮红 + 开心笑 */}
      <circle cx="94" cy="84" r="4.8" fill="#1B1917" />
      <circle cx="92.5" cy="82.4" r="1.7" fill="#FFFFFF" />
      <circle cx="114" cy="87" r="4.8" fill="#1B1917" />
      <circle cx="112.5" cy="85.4" r="1.7" fill="#FFFFFF" />
      <ellipse cx="85" cy="92" rx="5" ry="2.8" fill="#FF7B54" opacity="0.56" />
      <ellipse cx="120" cy="96" rx="5" ry="2.8" fill="#FF7B54" opacity="0.56" />
      <path d="M96 96 Q103 105 111 98" stroke="#1B1917" strokeWidth="3.3" strokeLinecap="round" fill="none" />

      {/* 潮酷攀岩头盔（贴合在香蕉顶部果颈，带出露出的香蕉木梗！） */}
      <g transform="translate(102, 42) rotate(12)">
        {/* 露出头盔顶的香蕉果蒂 */}
        <path d="M-4 -20 C-2 -28, 4 -30, 7 -26 L5 -18" fill="#6E4E26" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        {/* 橙色头盔 */}
        <path
          d="M-24 6 C-24 -12, -10 -22, 4 -21 C19 -20, 28 -8, 26 8 C12 4, -10 3, -24 6 Z"
          fill={`url(#${gHel})`}
          stroke="#1B1917"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path d="M-14 -11 C-6 -16, 4 -17, 12 -14" stroke="rgba(255,255,255,0.65)" strokeWidth="3.2" strokeLinecap="round" />
        <rect x="-8" y="-6" width="10" height="4.5" rx="2.2" fill="#1B1917" opacity="0.22" />
        <rect x="6" y="-5" width="10" height="4.5" rx="2.2" fill="#1B1917" opacity="0.22" />
      </g>
    </svg>
  );
}

/**
 * 2. 成就形象：香蕉战士 (WarriorBanana)
 * 标志性弯弧大香蕉 + 剥开半截香蕉皮化作超酷披风衣领 + 闪电头带 + 迷你金冠！
 */
export function WarriorBanana({ size = 136, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gBody = `wb-b-${uid}`;
  const gCape = `wb-c-${uid}`;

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
        <linearGradient id={gBody} x1="48" y1="28" x2="136" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF275" />
          <stop offset="50%" stopColor="#FFD200" />
          <stop offset="100%" stopColor="#F09E00" />
        </linearGradient>
        <linearGradient id={gCape} x1="26" y1="64" x2="156" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF722E" />
          <stop offset="100%" stopColor="#D93800" />
        </linearGradient>
      </defs>

      {/* 荣誉星芒 */}
      <path d="M26 40 L29 48 L37 51 L29 54 L26 62 L23 54 L15 51 L23 48 Z" fill="#FFD200" />
      <path d="M154 32 L156.5 38.5 L163 41 L156.5 43.5 L154 50 L151.5 43.5 L145 41 L151.5 38.5 Z" fill="#FF621F" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="160" rx="48" ry="8" fill="rgba(27,25,23,0.14)" />

      {/* 飘扬超人披风 */}
      <path
        d="M78 72 C48 84, 28 106, 22 132 C48 136, 74 134, 96 126 C122 136, 146 134, 160 120 C152 98, 136 78, 116 68 Z"
        fill={`url(#${gCape})`}
        stroke="#1B1917"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />

      {/* 左手高举闪电冲锋 */}
      <path d="M90 90 C62 86, 46 70, 42 56" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <circle cx="42" cy="54" r="8.5" fill="#FFD200" stroke="#1B1917" strokeWidth="3.2" />
      <path d="M43 24 L34 39 H41.5 L39.5 49 L51 34 H43.5 L45.5 24 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.2" strokeLinejoin="round" />

      {/* 右手叉腰 */}
      <path d="M124 98 C140 102, 142 118, 124 124" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />

      {/* 双腿与酷黑战靴 */}
      <path d="M76 136 L70 153 M108 135 L114 153" stroke="#1B1917" strokeWidth="7" strokeLinecap="round" />
      <rect x="54" y="148" width="24" height="11" rx="5.5" fill="#1B1917" />
      <rect x="106" y="148" width="24" height="11" rx="5.5" fill="#1B1917" />

      {/* 经典弯弧香蕉主体 */}
      <path
        d="M108 32 C130 50, 136 90, 118 120 C102 145, 64 148, 36 132 C30 128, 32 120, 40 118 C60 115, 76 102, 84 82 C90 64, 92 44, 92 32 C98 28, 104 29, 108 32 Z"
        fill={`url(#${gBody})`}
        stroke="#1B1917"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* 香蕉高光弧 + 小尾尖 */}
      <path d="M98 52 C94 74, 84 98, 64 113" stroke="rgba(255,255,255,0.72)" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M38 119 C31 120, 30 128, 36 132 C39 133, 41 130, 40 126 Z" fill="#5A3D20" />

      {/* 香蕉果蒂 + 战神金冠 */}
      <path d="M98 30 L102 19 C104 17, 108 18, 108 21 L106 31" fill="#6E4E26" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M84 34 L88 20 L98 27 L107 17 L112 28 L121 22 L117 37 Z" fill="#FFD200" stroke="#1B1917" strokeWidth="2.8" strokeLinejoin="round" />

      {/* 热血头带 */}
      <path d="M88 58 Q106 56 124 64 L125 73 Q106 65 86 67 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M124 66 C137 64, 148 69, 154 76 C144 78, 134 76, 124 73 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="105" cy="64" r="6.5" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.3" />
      <path d="M106 59.5 L102.5 64.5 H105.5 L104.5 68.5 L108.5 63.5 H105.5 L106 59.5 Z" fill="#FF621F" />

      {/* 自信战神表情 */}
      <path d="M88 78 L97 82 M119 81 L110 83" stroke="#1B1917" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="93" cy="87" r="4.5" fill="#1B1917" />
      <circle cx="91.8" cy="85.5" r="1.5" fill="#FFFFFF" />
      <circle cx="113" cy="89" r="4.5" fill="#1B1917" />
      <circle cx="111.8" cy="87.5" r="1.5" fill="#FFFFFF" />
      <path d="M94 98 Q103 107 113 100 Z" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2.6" strokeLinejoin="round" />

      {/* 胸口闪电星徽 */}
      <circle cx="94" cy="121" r="10" fill="#1B1917" />
      <path d="M95 114 L90 121.5 H94.5 L93 128 L99 120.5 H94.5 L95 114 Z" fill="#FFD200" />
    </svg>
  );
}

/**
 * 3. 新手形象：小香蕉 (BabyBanana)
 * 弯弯萌萌的迷你小香蕉宝宝，探出半剥开的可爱小果皮领子，好奇仰望绿色起步岩点！
 */
export function BabyBanana({ size = 124, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gBody = `bb-b-${uid}`;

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
        <linearGradient id={gBody} x1="40" y1="36" x2="118" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF58C" />
          <stop offset="52%" stopColor="#FFD824" />
          <stop offset="100%" stopColor="#F5AE00" />
        </linearGradient>
      </defs>

      {/* 上方悬浮彩色起步岩点 */}
      <g transform="translate(108, 18)">
        <path d="M4 16 C2 7, 10 1, 20 2 C29 3, 34 11, 31 19 C28 26, 7 25, 4 16 Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.8" />
        <circle cx="17" cy="12" r="2.4" fill="#FFFFFF" opacity="0.72" />
      </g>
      <circle cx="28" cy="54" r="4.5" fill="#FFD200" opacity="0.38" />
      <circle cx="20" cy="64" r="2.8" fill="#FF621F" opacity="0.38" />

      {/* 地面柔影 */}
      <ellipse cx="78" cy="140" rx="38" ry="7" fill="rgba(27,25,23,0.11)" />

      {/* 迷你小手（右手伸向岩点！） */}
      <path d="M76 92 C54 94, 40 86, 36 78" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
      <path d="M104 84 C114 78, 120 68, 120 58" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
      <circle cx="120" cy="56" r="5.8" fill="#FFD824" stroke="#1B1917" strokeWidth="2.6" />

      {/* 迷你橘色小攀岩鞋 */}
      <path d="M68 124 L65 134 M92 123 L95 134" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
      <ellipse cx="63" cy="136" rx="8.5" ry="4.6" fill="#FF621F" stroke="#1B1917" strokeWidth="2.6" />
      <ellipse cx="97" cy="136" rx="8.5" ry="4.6" fill="#FF621F" stroke="#1B1917" strokeWidth="2.6" />

      {/* 弯弯胖萌小香蕉身体（明显香蕉弧度 + 小尖尾！） */}
      <path
        d="M96 40 C114 54, 118 88, 104 112 C90 132, 56 136, 34 120 C29 116, 31 108, 38 107 C54 105, 68 96, 74 78 C79 64, 80 48, 80 40 C85 37, 92 37, 96 40 Z"
        fill={`url(#${gBody})`}
        stroke="#1B1917"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* 头顶嫩绿小果蒂 + 小芽叶 */}
      <path d="M84 39 C86 32, 91 29, 94 31 L93 40" fill="#7D9E28" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M93 32 C100 25, 108 26, 107 33 C103 37, 96 36, 93 32 Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.3" />
      {/* 小尾尖 + 高光弧 */}
      <path d="M36 108 C30 109, 29 116, 34 120 C37 121, 38 118, 38 115 Z" fill="#5A3D20" />
      <path d="M86 56 C82 74, 72 94, 54 105" stroke="rgba(255,255,255,0.78)" strokeWidth="4.2" strokeLinecap="round" />

      {/* 超萌大眼睛（微微仰望岩点） */}
      <circle cx="80" cy="80" r="5.5" fill="#1B1917" />
      <circle cx="81.6" cy="77.8" r="2" fill="#FFFFFF" />
      <circle cx="99" cy="82" r="5.5" fill="#1B1917" />
      <circle cx="100.6" cy="79.8" r="2" fill="#FFFFFF" />

      {/* 粉嫩腮红 + 小“w”甜笑 */}
      <ellipse cx="72" cy="88" rx="4.6" ry="2.7" fill="#FF7B54" opacity="0.58" />
      <ellipse cx="105" cy="90" rx="4.6" ry="2.7" fill="#FF7B54" opacity="0.58" />
      <path d="M85 90 Q89 95 93 91" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 4. 社交形象：香蕉搭子 (BuddyBananas)
 * 左右对称弯弧的两只潮流香蕉搭子击掌欢呼（一只戴蓝反戴帽、一只戴绿头带）！
 */
export function BuddyBananas({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gA = `bd-a-${uid}`;
  const gB = `bd-b-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 160"
      fill="none"
      aria-hidden="true"
      className={cx('si-mascot', floating && 'si-banana-float', className)}
    >
      <defs>
        <linearGradient id={gA} x1="22" y1="32" x2="88" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF066" />
          <stop offset="100%" stopColor="#F5AE00" />
        </linearGradient>
        <linearGradient id={gB} x1="112" y1="32" x2="178" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE85A" />
          <stop offset="100%" stopColor="#FFA400" />
        </linearGradient>
      </defs>

      {/* 地面柔影 */}
      <ellipse cx="100" cy="145" rx="74" ry="8" fill="rgba(27,25,23,0.12)" />

      {/* 击掌星芒 */}
      <path d="M100 28 L103 38 L112 41 L103 44 L100 54 L97 44 L88 41 L97 38 Z" fill="#FF621F" />
      <circle cx="86" cy="30" r="3" fill="#FFD200" />
      <circle cx="115" cy="32" r="2.6" fill="#14A85D" />

      {/* 左香蕉搭子（向右弯弧 + 蓝反戴鸭舌帽） */}
      <g>
        <path d="M54 126 L50 140 M74 125 L78 140" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
        <path d="M62 86 C80 82, 92 70, 98 56" stroke="#1B1917" strokeWidth="6" strokeLinecap="round" />
        <path d="M36 96 C26 92, 20 84, 22 76" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
        <circle cx="22" cy="74" r="5" fill="#FFD200" stroke="#1B1917" strokeWidth="2.4" />
        <path
          d="M52 44 C36 58, 32 90, 44 114 C56 134, 80 134, 92 120 C95 116, 93 110, 88 110 C74 108, 66 96, 66 78 C66 64, 66 50, 66 44 C62 41, 56 41, 52 44 Z"
          fill={`url(#${gA})`}
          stroke="#1B1917"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* 蓝色反戴帽 */}
        <path d="M44 54 C46 39, 60 35, 72 42 C74 46, 74 50, 74 54 Z" fill="#007AFF" stroke="#1B1917" strokeWidth="2.8" />
        <path d="M46 52 L32 54" stroke="#007AFF" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M46 52 L32 54" stroke="#1B1917" strokeWidth="2.5" strokeLinecap="round" />
        {/* 开心眯眼 */}
        <path d="M44 78 Q49 73 54 78 M59 77 Q64 72 68 77" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M51 87 Q57 94 64 87" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </g>

      {/* 右香蕉搭子（向左弯弧 + 绿运动头带） */}
      <g>
        <path d="M126 125 L122 140 M146 126 L150 140" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
        <path d="M138 86 C120 82, 108 70, 102 56" stroke="#1B1917" strokeWidth="6" strokeLinecap="round" />
        <path d="M164 96 C174 92, 180 84, 178 76" stroke="#1B1917" strokeWidth="5.8" strokeLinecap="round" />
        <circle cx="178" cy="74" r="5" fill="#FFE85A" stroke="#1B1917" strokeWidth="2.4" />
        <path
          d="M148 44 C164 58, 168 90, 156 114 C144 134, 120 134, 108 120 C105 116, 107 110, 112 110 C126 108, 134 96, 134 78 C134 64, 134 50, 134 44 C138 41, 144 41, 148 44 Z"
          fill={`url(#${gB})`}
          stroke="#1B1917"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* 果蒂 */}
        <path d="M138 42 L142 33 C144 32, 147 34, 146 37 L144 43" fill="#6E4E26" stroke="#1B1917" strokeWidth="2.6" />
        {/* 森林绿头带 */}
        <path d="M131 60 Q145 56 158 63 L159 70 Q145 64 130 67 Z" fill="#14A85D" stroke="#1B1917" strokeWidth="2.5" />
        {/* 元气大眼 */}
        <circle cx="136" cy="79" r="3.8" fill="#1B1917" />
        <circle cx="135" cy="77.6" r="1.3" fill="#FFFFFF" />
        <circle cx="151" cy="80" r="3.8" fill="#1B1917" />
        <circle cx="150" cy="78.6" r="1.3" fill="#FFFFFF" />
        <path d="M137 89 Q143 96 150 89" stroke="#1B1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </g>

      {/* 击掌合手 */}
      <circle cx="100" cy="54" r="8" fill="#FFD200" stroke="#1B1917" strokeWidth="3" />
    </svg>
  );
}

/**
 * 固定品牌 Logo：卡通大香蕉图形 + 香蕉攀岩中文名 + BANANA CLIMB 英文名
 */
export interface BananaClimbLogoProps {
  size?: 'sm' | 'md' | 'lg';
  kicker?: string;
  className?: string;
  onDark?: boolean;
}

export function BananaClimbLogo({ size = 'md', kicker, className, onDark }: BananaClimbLogoProps) {
  const iconPx = size === 'sm' ? 32 : size === 'lg' ? 48 : 38;
  return (
    <div
      className={cx('si-brand-logo', className)}
      data-size={size}
      data-dark={onDark ? 'true' : undefined}
    >
      <span className="si-brand-badge" aria-hidden="true">
        <ClimberBanana size={iconPx} />
      </span>
      <span className="si-brand-copy">
        <span className="si-brand-row">
          <span className="si-brand-cn">香蕉攀岩</span>
          <span className="si-brand-en">BANANA CLIMB</span>
        </span>
        {kicker && <span className="si-brand-kicker">{kicker}</span>}
      </span>
    </div>
  );
}
