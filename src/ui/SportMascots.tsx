import { useId } from 'react';
import type { SportType } from '@/sports/types';
import { ClimberBanana, type MascotProps } from './BananaMascots';
import { cx } from './cx';

export const SPORT_MASCOT_NAMES: Record<SportType, string> = {
  climbing: '攀岩小猴',
  running: '疾风小猎豹',
  fitness: '大力小熊',
  cycling: '破风小狐狸',
  hiking: '山野小山羊',
  swimming: '浪花小水獭',
};

/**
 * 2. 跑步主角：疾风小猎豹 (RunnerCheetah)
 * 与攀岩小猴同画风：#1B1917 暖墨描边 + 阳光金橘渐层毛色 + 珊瑚橙运动发带 + 疾风跑姿与竞速跑鞋！
 */
export function RunnerCheetah({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `rc-f-${uid}`;
  const gBelly = `rc-b-${uid}`;
  const gShoe = `rc-s-${uid}`;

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
        <linearGradient id={gFur} x1="48" y1="28" x2="132" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD24A" />
          <stop offset="55%" stopColor="#F5A623" />
          <stop offset="100%" stopColor="#DE7A14" />
        </linearGradient>
        <linearGradient id={gBelly} x1="68" y1="60" x2="112" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7DC" />
          <stop offset="100%" stopColor="#FDE0A6" />
        </linearGradient>
        <linearGradient id={gShoe} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF7A38" />
          <stop offset="100%" stopColor="#E64810" />
        </linearGradient>
      </defs>

      {/* 背景疾风线条 */}
      <path d="M16 54 H40 M12 68 H32 M140 42 H162" stroke="#FF621F" strokeWidth="3.4" strokeLinecap="round" opacity="0.28" />
      <circle cx="154" cy="56" r="3" fill="#FFD200" opacity="0.7" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="46" ry="7.5" fill="rgba(27,25,23,0.13)" />

      {/* 猎豹修长扬起的斑点尾巴 */}
      <path
        d="M64 126 C40 124, 24 106, 30 88 C33 78, 43 78, 46 84"
        stroke="#1B1917"
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M64 126 C40 124, 24 106, 30 88 C33 78, 43 78, 46 84"
        stroke={`url(#${gFur})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="30" cy="96" r="2.2" fill="#1B1917" />
      <circle cx="38" cy="113" r="2.2" fill="#1B1917" />

      {/* 左臂向后摆臂 */}
      <path d="M70 108 C54 114, 46 106, 40 94" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M70 108 C54 114, 46 106, 40 94" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="39" cy="92" r="7" fill={`url(#${gBelly})`} stroke="#1B1917" strokeWidth="3" />

      {/* 右臂向前冲刺摆臂 */}
      <path d="M114 108 C132 106, 142 96, 146 82" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M114 108 C132 106, 142 96, 146 82" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="147" cy="80" r="7" fill={`url(#${gBelly})`} stroke="#1B1917" strokeWidth="3" />

      {/* 奔跑双腿 + 亮橙竞速跑鞋 */}
      <path d="M78 134 C68 144, 58 146, 52 142" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M78 134 C68 144, 58 146, 52 142" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <g transform="translate(32, 134) rotate(-22)">
        <path d="M4 12 C4 5, 14 2, 26 4 L32 10 C33 14, 28 17, 18 17 L6 16 C3 16, 3 13, 4 12Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M4 14 H30" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M12 7 L22 7" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <path d="M104 134 C112 144, 118 148, 124 150" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M104 134 C112 144, 118 148, 124 150" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <g transform="translate(110, 142) rotate(12)">
        <path d="M3 10 L9 4 C21 2, 31 5, 31 12 C32 13, 32 16, 29 16 L17 17 C7 17, 2 14, 3 10Z" fill={`url(#${gShoe})`} stroke="#1B1917" strokeWidth="2.8" />
        <path d="M6 14 H30" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M14 7 L23 7" stroke="#FFD200" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* 身体 + 浅奶白肚皮 + 运动号码背心 */}
      <ellipse cx="92" cy="118" rx="27" ry="25" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="92" cy="121" rx="16" ry="16" fill={`url(#${gBelly})`} />
      <path d="M71 106 Q92 114 113 106 L116 128 Q92 135 68 128 Z" fill="#007AFF" stroke="#1B1917" strokeWidth="2.8" />
      <rect x="81" y="114" width="22" height="12" rx="4" fill="#FFFFFF" stroke="#1B1917" strokeWidth="2" />
      <path d="M87 120 H97" stroke="#FF621F" strokeWidth="2.4" strokeLinecap="round" />

      {/* 圆圆猎豹小耳 */}
      <circle cx="58" cy="48" r="12" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="58" cy="49" r="6" fill={`url(#${gBelly})`} />
      <circle cx="124" cy="48" r="12" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="124" cy="49" r="6" fill={`url(#${gBelly})`} />

      {/* 头部轮廓 */}
      <ellipse cx="91" cy="69" rx="36" ry="32" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      {/* 猎豹经典小斑点 */}
      <circle cx="66" cy="59" r="2.6" fill="#7A3E0A" opacity="0.7" />
      <circle cx="116" cy="59" r="2.6" fill="#7A3E0A" opacity="0.7" />
      <circle cx="62" cy="70" r="2.1" fill="#7A3E0A" opacity="0.65" />
      <circle cx="120" cy="70" r="2.1" fill="#7A3E0A" opacity="0.65" />

      {/* 猎豹浅奶白吻部 */}
      <ellipse cx="91" cy="82" rx="19" ry="13" fill={`url(#${gBelly})`} />
      {/* 标志性猎豹泪痕 */}
      <path d="M77 74 Q74 82 78 86" stroke="#1B1917" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.72" />
      <path d="M105 74 Q108 82 104 86" stroke="#1B1917" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.72" />

      {/* 珊瑚橙运动发带 + 飘动尾带 */}
      <path d="M56 54 Q91 44 126 54 L128 62 Q91 52 54 62 Z" fill="#FF621F" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M126 57 C138 54, 146 58, 152 54" stroke="#FF621F" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M126 57 C138 54, 146 58, 152 54" stroke="#1B1917" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
      <circle cx="91" cy="53" r="3" fill="#FFD200" />

      {/* 同系列元气大眼 + 腮红 + 鼻 + 笑容 */}
      <circle cx="78" cy="70" r="4.8" fill="#1B1917" />
      <circle cx="76.5" cy="68.3" r="1.7" fill="#FFFFFF" />
      <circle cx="104" cy="70" r="4.8" fill="#1B1917" />
      <circle cx="102.5" cy="68.3" r="1.7" fill="#FFFFFF" />
      <ellipse cx="68" cy="78" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <ellipse cx="114" cy="78" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <path d="M87 77 L95 77 L91 81 Z" fill="#1B1917" />
      <path d="M83 84 Q91 91 99 84" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 3. 健身主角：大力小熊 (FitnessBear)
 * 暖可可壮萌小熊 + 紫色运动护腕与头带 + 双手高举香蕉金配重杠铃！
 */
export function FitnessBear({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `fb-f-${uid}`;
  const gFace = `fb-fc-${uid}`;
  const gGold = `fb-g-${uid}`;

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
        <linearGradient id={gFur} x1="52" y1="36" x2="128" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B67649" />
          <stop offset="55%" stopColor="#8B522D" />
          <stop offset="100%" stopColor="#65381A" />
        </linearGradient>
        <linearGradient id={gFace} x1="68" y1="64" x2="112" y2="142" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE7C8" />
          <stop offset="100%" stopColor="#EAC290" />
        </linearGradient>
        <linearGradient id={gGold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE142" />
          <stop offset="100%" stopColor="#F0A800" />
        </linearGradient>
      </defs>

      {/* 背景力量火花 */}
      <path d="M148 56 l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6Z" fill="#7C3AED" opacity="0.28" />
      <circle cx="28" cy="64" r="3.2" fill="#FFD200" opacity="0.7" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="48" ry="7.5" fill="rgba(27,25,23,0.13)" />

      {/* 顶举杠铃：亮黑杆 + 香蕉金大杠铃片 */}
      <line x1="20" y1="30" x2="160" y2="30" stroke="#1B1917" strokeWidth="6" strokeLinecap="round" />
      <rect x="20" y="13" width="14" height="34" rx="5" fill={`url(#${gGold})`} stroke="#1B1917" strokeWidth="3" />
      <rect x="34" y="18" width="9" height="24" rx="4" fill="#7C3AED" stroke="#1B1917" strokeWidth="2.8" />
      <rect x="146" y="13" width="14" height="34" rx="5" fill={`url(#${gGold})`} stroke="#1B1917" strokeWidth="3" />
      <rect x="137" y="18" width="9" height="24" rx="4" fill="#7C3AED" stroke="#1B1917" strokeWidth="2.8" />

      {/* 双臂高举杠铃 + 紫色护腕 */}
      <path d="M66 106 C50 86, 48 58, 54 34" stroke="#1B1917" strokeWidth="13" strokeLinecap="round" />
      <path d="M66 106 C50 86, 48 58, 54 34" stroke={`url(#${gFur})`} strokeWidth="6.8" strokeLinecap="round" />
      <rect x="46" y="42" width="14" height="10" rx="4" fill="#7C3AED" stroke="#1B1917" strokeWidth="2.4" />
      <circle cx="54" cy="31" r="8" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3" />

      <path d="M114 106 C130 86, 132 58, 126 34" stroke="#1B1917" strokeWidth="13" strokeLinecap="round" />
      <path d="M114 106 C130 86, 132 58, 126 34" stroke={`url(#${gFur})`} strokeWidth="6.8" strokeLinecap="round" />
      <rect x="120" y="42" width="14" height="10" rx="4" fill="#7C3AED" stroke="#1B1917" strokeWidth="2.4" />
      <circle cx="126" cy="31" r="8" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3" />

      {/* 稳健双腿 + 训练鞋 */}
      <path d="M74 138 L70 151" stroke="#1B1917" strokeWidth="12" strokeLinecap="round" />
      <path d="M74 138 L70 151" stroke={`url(#${gFur})`} strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="66" cy="154" rx="13" ry="7" fill="#18181B" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M58 154 H74" stroke="#FFD200" strokeWidth="2.2" strokeLinecap="round" />

      <path d="M106 138 L110 151" stroke="#1B1917" strokeWidth="12" strokeLinecap="round" />
      <path d="M106 138 L110 151" stroke={`url(#${gFur})`} strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="114" cy="154" rx="13" ry="7" fill="#18181B" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M106 154 H122" stroke="#FFD200" strokeWidth="2.2" strokeLinecap="round" />

      {/* 壮萌圆熊身 + 紫色运动背心 */}
      <ellipse cx="90" cy="122" rx="32" ry="27" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path d="M64 110 Q90 120 116 110 L119 136 Q90 144 61 136 Z" fill="#7C3AED" stroke="#1B1917" strokeWidth="3" />
      <circle cx="90" cy="125" r="7" fill="#FFD200" stroke="#1B1917" strokeWidth="2.2" />

      {/* 圆润小熊耳 */}
      <circle cx="60" cy="56" r="12.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="60" cy="56" r="6.2" fill={`url(#${gFace})`} />
      <circle cx="120" cy="56" r="12.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" />
      <circle cx="120" cy="56" r="6.2" fill={`url(#${gFace})`} />

      {/* 圆圆小熊头 */}
      <ellipse cx="90" cy="76" rx="35" ry="31" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="90" cy="86" rx="18" ry="13" fill={`url(#${gFace})`} />

      {/* 元气大眼 + 腮红 + 熊鼻 + 自信笑 */}
      <circle cx="77" cy="75" r="4.7" fill="#1B1917" />
      <circle cx="75.6" cy="73.4" r="1.6" fill="#FFFFFF" />
      <circle cx="103" cy="75" r="4.7" fill="#1B1917" />
      <circle cx="101.6" cy="73.4" r="1.6" fill="#FFFFFF" />
      <ellipse cx="67" cy="82" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.54" />
      <ellipse cx="113" cy="82" rx="5.2" ry="2.8" fill="#FF785A" opacity="0.54" />
      <ellipse cx="90" cy="82" rx="4.5" ry="3.2" fill="#1B1917" />
      <path d="M82 90 Q90 96 98 90" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 4. 骑行主角：破风小狐狸 (CyclistFox)
 * 活力赤橙蓬松大尾小狐狸 + 尖尖大耳 + 酷炫蓝金气动骑行盔与护目风镜！
 */
export function CyclistFox({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `cf-f-${uid}`;
  const gHel = `cf-h-${uid}`;
  const gVisor = `cf-v-${uid}`;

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
        <linearGradient id={gFur} x1="48" y1="30" x2="132" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8A3D" />
          <stop offset="55%" stopColor="#F05A1A" />
          <stop offset="100%" stopColor="#C83E0E" />
        </linearGradient>
        <linearGradient id={gHel} x1="54" y1="22" x2="128" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B9EFF" />
          <stop offset="100%" stopColor="#005CC5" />
        </linearGradient>
        <linearGradient id={gVisor} x1="60" y1="54" x2="120" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE142" />
          <stop offset="100%" stopColor="#FF9500" />
        </linearGradient>
      </defs>

      {/* 背景速度光环与车轮弧线 */}
      <circle cx="146" cy="128" r="20" stroke="#0062CC" strokeWidth="3" strokeDasharray="6 5" opacity="0.22" />
      <path d="M18 46 H42 M14 58 H32" stroke="#0062CC" strokeWidth="3" strokeLinecap="round" opacity="0.25" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="46" ry="7.5" fill="rgba(27,25,23,0.13)" />

      {/* 狐狸蓬松白尖大尾巴 */}
      <path
        d="M114 126 C144 128, 162 108, 156 88 C152 76, 136 78, 132 92 C128 104, 120 112, 110 116 Z"
        fill={`url(#${gFur})`}
        stroke="#1B1917"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M156 88 C153 78, 140 78, 136 88 C142 93, 150 94, 156 88 Z"
        fill="#FFF8EB"
      />

      {/* 双臂前伸握公路车弯把 */}
      <path d="M68 108 C50 114, 42 120, 44 130" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M68 108 C50 114, 42 120, 44 130" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <path d="M114 108 C132 114, 140 120, 138 130" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M114 108 C132 114, 140 120, 138 130" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />

      {/* 公路车把 + 黄色把带 */}
      <path d="M40 132 H142" stroke="#1B1917" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M40 132 C34 132, 34 146, 44 146 M142 132 C148 132, 148 146, 138 146" stroke="#FFD200" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <circle cx="46" cy="132" r="7" fill="#18181B" stroke="#1B1917" strokeWidth="2.5" />
      <circle cx="136" cy="132" r="7" fill="#18181B" stroke="#1B1917" strokeWidth="2.5" />

      {/* 双腿 + 锁鞋 */}
      <path d="M78 136 L74 150" stroke="#1B1917" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M78 136 L74 150" stroke={`url(#${gFur})`} strokeWidth="4.4" strokeLinecap="round" />
      <ellipse cx="70" cy="154" rx="12" ry="6.5" fill="#0062CC" stroke="#1B1917" strokeWidth="2.8" />

      <path d="M104 136 L108 150" stroke="#1B1917" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M104 136 L108 150" stroke={`url(#${gFur})`} strokeWidth="4.4" strokeLinecap="round" />
      <ellipse cx="112" cy="154" rx="12" ry="6.5" fill="#0062CC" stroke="#1B1917" strokeWidth="2.8" />

      {/* 身体 + 蓝金骑行服 */}
      <ellipse cx="91" cy="119" rx="26" ry="24" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path d="M69 107 Q91 114 113 107 L115 130 Q91 136 67 130 Z" fill="#0062CC" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M91 111 V133" stroke="#FFD200" strokeWidth="3" strokeLinecap="round" />

      {/* 狐狸尖尖大耳（从头盔两侧露出） */}
      <path d="M54 62 L44 32 L72 48 Z" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M55 56 L50 40 L65 49 Z" fill="#FFF7E6" />
      <path d="M128 62 L138 32 L110 48 Z" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M127 56 L132 40 L117 49 Z" fill="#FFF7E6" />

      {/* 小狐狸头部 + 经典奶油双颊脸谱 */}
      <ellipse cx="91" cy="71" rx="36" ry="30" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path
        d="M57 76 C66 72, 78 76, 91 84 C104 76, 116 72, 125 76 C122 92, 108 100, 91 100 C74 100, 60 92, 57 76 Z"
        fill="#FFF7E6"
      />

      {/* 气动蓝金骑行头盔 */}
      <path
        d="M55 56 C57 32, 74 22, 91 22 C108 22, 125 32, 127 56 Q91 48 55 56 Z"
        fill={`url(#${gHel})`}
        stroke="#1B1917"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path d="M74 34 H108" stroke="#FFD200" strokeWidth="3.4" strokeLinecap="round" />
      {/* 酷炫香蕉金护目风镜（半透明可透出亮眼） */}
      <rect x="65" y="61" width="52" height="16" rx="8" fill={`url(#${gVisor})`} fillOpacity="0.88" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M73 66 L80 66" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
      <circle cx="79" cy="69" r="3.6" fill="#1B1917" />
      <circle cx="103" cy="69" r="3.6" fill="#1B1917" />

      {/* 腮红 + 小鼻 + 微笑 */}
      <ellipse cx="69" cy="82" rx="4.8" ry="2.6" fill="#FF785A" opacity="0.52" />
      <ellipse cx="113" cy="82" rx="4.8" ry="2.6" fill="#FF785A" opacity="0.52" />
      <ellipse cx="91" cy="82" rx="3.4" ry="2.3" fill="#1B1917" />
      <path d="M84 88 Q91 94 98 88" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 5. 徒步主角：山野小山羊 (HikerGoat)
 * 奶油白元气小山羊 + 金棕弯弯犄角 + 森林绿户外登山包 + 登山杖！
 */
export function HikerGoat({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `hg-f-${uid}`;
  const gPack = `hg-p-${uid}`;
  const gHorn = `hg-h-${uid}`;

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
        <linearGradient id={gFur} x1="56" y1="36" x2="126" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F5EFE2" />
          <stop offset="100%" stopColor="#E3D7C2" />
        </linearGradient>
        <linearGradient id={gPack} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#148549" />
        </linearGradient>
        <linearGradient id={gHorn} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F6C86E" />
          <stop offset="100%" stopColor="#B87424" />
        </linearGradient>
      </defs>

      {/* 背景远山轮廓 */}
      <path d="M18 148 L48 106 L72 134 L94 114 L126 148 Z" fill="#14A85D" opacity="0.12" />
      <circle cx="148" cy="42" r="9" fill="#FFD200" opacity="0.35" />

      {/* 地面柔影 */}
      <ellipse cx="90" cy="161" rx="46" ry="7.5" fill="rgba(27,25,23,0.13)" />

      {/* 森林绿户外登山双肩包（从身侧露出） */}
      <rect x="52" y="92" width="76" height="46" rx="18" fill={`url(#${gPack})`} stroke="#1B1917" strokeWidth="3.4" />
      <rect x="58" y="85" width="64" height="14" rx="7" fill="#FFD200" stroke="#1B1917" strokeWidth="2.8" />

      {/* 右手握登山杖 */}
      <line x1="142" y1="74" x2="148" y2="158" stroke="#1B1917" strokeWidth="4.6" strokeLinecap="round" />
      <line x1="138" y1="146" x2="154" y2="146" stroke="#FF621F" strokeWidth="4" strokeLinecap="round" />
      <path d="M114 110 C128 108, 136 98, 140 88" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M114 110 C128 108, 136 98, 140 88" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="141" cy="86" r="7" fill="#574A3E" stroke="#1B1917" strokeWidth="2.8" />

      {/* 左手打招呼 */}
      <path d="M66 110 C50 104, 42 92, 38 80" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M66 110 C50 104, 42 92, 38 80" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="37" cy="78" r="7" fill="#574A3E" stroke="#1B1917" strokeWidth="2.8" />

      {/* 双腿 + 棕色徒步靴 */}
      <path d="M77 136 L73 151" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M77 136 L73 151" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <ellipse cx="69" cy="154" rx="12" ry="6.5" fill="#92400E" stroke="#1B1917" strokeWidth="2.8" />

      <path d="M103 136 L107 151" stroke="#1B1917" strokeWidth="10" strokeLinecap="round" />
      <path d="M103 136 L107 151" stroke={`url(#${gFur})`} strokeWidth="4.6" strokeLinecap="round" />
      <ellipse cx="111" cy="154" rx="12" ry="6.5" fill="#92400E" stroke="#1B1917" strokeWidth="2.8" />

      {/* 小山羊身体 + 背包肩带与胸扣 */}
      <ellipse cx="90" cy="120" rx="27" ry="25" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path d="M72 102 V136 M108 102 V136" stroke="#14A85D" strokeWidth="5" strokeLinecap="round" />
      <path d="M72 118 H108" stroke="#1B1917" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="85" y="114" width="10" height="8" rx="3" fill="#FFD200" stroke="#1B1917" strokeWidth="2" />

      {/* 弯弯金棕小犄角 */}
      <path d="M72 44 C64 26, 54 22, 48 30 C56 32, 61 38, 64 48 Z" fill={`url(#${gHorn})`} stroke="#1B1917" strokeWidth="3" strokeLinejoin="round" />
      <path d="M108 44 C116 26, 126 22, 132 30 C124 32, 119 38, 116 48 Z" fill={`url(#${gHorn})`} stroke="#1B1917" strokeWidth="3" strokeLinejoin="round" />

      {/* 俏皮小山羊垂耳 */}
      <ellipse cx="52" cy="68" rx="13" ry="7" transform="rotate(-18 52 68)" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />
      <ellipse cx="128" cy="68" rx="13" ry="7" transform="rotate(18 128 68)" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />

      {/* 头部轮廓 + 小羊胡须 */}
      <ellipse cx="90" cy="70" rx="34" ry="31" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <path d="M84 99 L90 108 L96 99 Z" fill="#F5EFE2" stroke="#1B1917" strokeWidth="2.6" strokeLinejoin="round" />

      {/* 额头蓬松刘海 + 户外探索草帽带 */}
      <path d="M78 44 Q90 36 102 44" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" fill="none" />

      {/* 同系列元气大眼 + 腮红 + 鼻 + 笑容 */}
      <circle cx="77" cy="70" r="4.7" fill="#1B1917" />
      <circle cx="75.6" cy="68.4" r="1.6" fill="#FFFFFF" />
      <circle cx="103" cy="70" r="4.7" fill="#1B1917" />
      <circle cx="101.6" cy="68.4" r="1.6" fill="#FFFFFF" />
      <ellipse cx="67" cy="78" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <ellipse cx="113" cy="78" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <path d="M87 78 L93 78 L90 81.5 Z" fill="#8C5A3C" />
      <path d="M82 85 Q90 92 98 85" stroke="#1B1917" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * 6. 游泳主角：浪花小水獭 (SwimmerOtter)
 * 暖棕圆润萌水獭 + 俏皮小胡须 + 海洋蓝泳帽 + 香蕉金护目泳镜 + 轻盈水花波纹！
 */
export function SwimmerOtter({ size = 148, className, floating }: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const gFur = `so-f-${uid}`;
  const gFace = `so-fc-${uid}`;
  const gCap = `so-c-${uid}`;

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
        <linearGradient id={gFur} x1="54" y1="36" x2="128" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A97D5D" />
          <stop offset="55%" stopColor="#855C40" />
          <stop offset="100%" stopColor="#634029" />
        </linearGradient>
        <linearGradient id={gFace} x1="68" y1="58" x2="112" y2="138" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBF1E3" />
          <stop offset="100%" stopColor="#E9D3B8" />
        </linearGradient>
        <linearGradient id={gCap} x1="56" y1="24" x2="124" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
      </defs>

      {/* 背景水泡与波纹 */}
      <circle cx="30" cy="48" r="5" fill="#22D3EE" opacity="0.32" />
      <circle cx="150" cy="56" r="6.5" fill="#0891B2" opacity="0.22" />
      <circle cx="144" cy="40" r="3" fill="#FFD200" opacity="0.65" />

      {/* 水面柔影波浪 */}
      <ellipse cx="90" cy="158" rx="52" ry="9" fill="#0891B2" opacity="0.16" />

      {/* 水獭流线尾巴 */}
      <path
        d="M114 128 C138 134, 156 124, 158 110 C150 112, 138 118, 114 116 Z"
        fill={`url(#${gFur})`}
        stroke="#1B1917"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* 划水双臂 */}
      <path d="M66 112 C48 106, 38 96, 36 82" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M66 112 C48 106, 38 96, 36 82" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="35" cy="80" r="7" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="2.8" />

      <path d="M114 112 C132 106, 142 96, 144 82" stroke="#1B1917" strokeWidth="10.5" strokeLinecap="round" />
      <path d="M114 112 C132 106, 142 96, 144 82" stroke={`url(#${gFur})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="145" cy="80" r="7" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="2.8" />

      {/* 小脚蹼 */}
      <ellipse cx="72" cy="149" rx="13" ry="6.5" transform="rotate(-10 72 149)" fill="#0891B2" stroke="#1B1917" strokeWidth="2.8" />
      <ellipse cx="108" cy="149" rx="13" ry="6.5" transform="rotate(10 108 149)" fill="#0891B2" stroke="#1B1917" strokeWidth="2.8" />

      {/* 圆润水獭身体 + 海洋蓝泳衣 */}
      <ellipse cx="90" cy="121" rx="28" ry="26" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="90" cy="123" rx="17" ry="17" fill={`url(#${gFace})`} />
      <path d="M67 124 Q90 132 113 124 L112 138 Q90 144 68 138 Z" fill="#0891B2" stroke="#1B1917" strokeWidth="2.8" />
      <path d="M74 132 H106" stroke="#FFD200" strokeWidth="2.6" strokeLinecap="round" />

      {/* 小圆水獭耳 */}
      <circle cx="56" cy="64" r="9.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />
      <circle cx="124" cy="64" r="9.5" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.2" />

      {/* 头部 + 浅奶白圆脸 */}
      <ellipse cx="90" cy="70" rx="35" ry="31" fill={`url(#${gFur})`} stroke="#1B1917" strokeWidth="3.6" />
      <ellipse cx="90" cy="79" rx="27" ry="20" fill={`url(#${gFace})`} />

      {/* 海洋蓝泳帽 + 香蕉金泳镜（戴在额头！） */}
      <path
        d="M55 62 C56 36, 72 28, 90 28 C108 28, 124 36, 125 62 Q90 52 55 62 Z"
        fill={`url(#${gCap})`}
        stroke="#1B1917"
        strokeWidth="3.4"
      />
      <rect x="64" y="46" width="23" height="14" rx="7" fill="#FFD200" stroke="#1B1917" strokeWidth="2.6" />
      <rect x="93" y="46" width="23" height="14" rx="7" fill="#FFD200" stroke="#1B1917" strokeWidth="2.6" />
      <line x1="87" y1="53" x2="93" y2="53" stroke="#1B1917" strokeWidth="2.8" />
      <circle cx="72" cy="51" r="2.2" fill="#FFFFFF" opacity="0.85" />
      <circle cx="101" cy="51" r="2.2" fill="#FFFFFF" opacity="0.85" />

      {/* 元气大眼 + 腮红 + 俏皮小胡须 + 水獭鼻 */}
      <circle cx="77" cy="73" r="4.6" fill="#1B1917" />
      <circle cx="75.6" cy="71.4" r="1.6" fill="#FFFFFF" />
      <circle cx="103" cy="73" r="4.6" fill="#1B1917" />
      <circle cx="101.6" cy="71.4" r="1.6" fill="#FFFFFF" />
      <ellipse cx="67" cy="81" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <ellipse cx="113" cy="81" rx="5" ry="2.7" fill="#FF785A" opacity="0.54" />
      <ellipse cx="90" cy="79" rx="4.4" ry="3" fill="#4A2E1B" />
      <path d="M83 86 Q90 92 97 86" stroke="#1B1917" strokeWidth="2.9" strokeLinecap="round" fill="none" />
      <path d="M58 79 L68 81 M57 84 L67 84 M122 79 L112 81 M123 84 L113 84" stroke="#1B1917" strokeWidth="2" strokeLinecap="round" opacity="0.65" />

      {/* 底部灵动浪花线 */}
      <path d="M36 156 Q54 148 72 156 T108 156 T144 156" stroke="#0891B2" strokeWidth="3.2" strokeLinecap="round" fill="none" opacity="0.65" />
    </svg>
  );
}

export interface SportMascotProps extends MascotProps {
  sport: SportType;
}

/** 统一运动动物分发组件：6 项运动各对应 1 只同画风专属动物主角 */
export function SportMascot({ sport, size = 64, className, floating }: SportMascotProps) {
  switch (sport) {
    case 'running':
      return <RunnerCheetah size={size} className={className} floating={floating} />;
    case 'fitness':
      return <FitnessBear size={size} className={className} floating={floating} />;
    case 'cycling':
      return <CyclistFox size={size} className={className} floating={floating} />;
    case 'hiking':
      return <HikerGoat size={size} className={className} floating={floating} />;
    case 'swimming':
      return <SwimmerOtter size={size} className={className} floating={floating} />;
    case 'climbing':
    default:
      return <ClimberBanana size={size} className={className} floating={floating} />;
  }
}
