import type { CSSProperties } from 'react';

export interface BadgeIconProps {
  /** 与 BadgeDef.icon 对应 */
  icon: string;
  size?: number;
  className?: string;
}

const num: CSSProperties = {
  fontFamily: 'var(--f-display)',
  fontSize: 17,
  fill: 'currentColor',
  letterSpacing: '0.02em',
};

/** 徽章图标:全部手绘 SVG,岩点 / 贴纸风格,单色(currentColor) */
export default function BadgeIcon({ icon, size = 48, className }: BadgeIconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icon === 'first' && (
        <>
          <path d="M15 10v28" />
          <path d="M15 11h17l-4 6 4 6H15z" fill="currentColor" stroke="none" />
          <path d="M8 40c4-4 8-5 16-5s12 1 16 5" />
          <ellipse cx="15" cy="38" rx="5" ry="2.6" fill="currentColor" stroke="none" opacity="0.5" />
        </>
      )}

      {icon === 'bolt' && (
        <>
          <path d="M27 4 12 26h9l-2 18 17-24h-9z" fill="currentColor" stroke="currentColor" strokeWidth={2} />
        </>
      )}

      {icon === 'ten' && (
        <>
          <path d="M8 38h32" strokeWidth={3.4} />
          <text x="24" y="27" textAnchor="middle" style={num} stroke="none">
            10
          </text>
          <path d="M12 43h6M21 43h6M30 43h6" strokeWidth={2.2} />
        </>
      )}

      {icon === 'century' && (
        <>
          <path d="M9 24c0-9 7-15 15-15s15 6 15 15" />
          <path d="M39 24c0 9-7 15-15 15S9 33 9 24" />
          <text x="24" y="29" textAnchor="middle" style={{ ...num, fontSize: 14 }} stroke="none">
            100
          </text>
        </>
      )}

      {icon === 'regular' && (
        <>
          <rect x="8" y="11" width="32" height="28" rx="3" />
          <path d="M8 19h32M16 7v7M32 7v7" />
          <path d="M16 27h4M24 27h4M32 27h4M16 33h4M24 33h4" strokeWidth={3} />
        </>
      )}

      {icon === 'local' && (
        <>
          <path d="M7 22 24 8l17 14" />
          <path d="M11 22v17h26V22" />
          <rect x="20" y="28" width="8" height="11" fill="currentColor" stroke="none" />
        </>
      )}

      {icon === 'v3' && (
        <>
          <path d="M24 5 41 15v18L24 43 7 33V15z" />
          <text x="24" y="29" textAnchor="middle" style={num} stroke="none">
            V3
          </text>
        </>
      )}

      {icon === 'v5' && (
        <>
          <path d="M24 5 41 15v18L24 43 7 33V15z" fill="currentColor" fillOpacity="0.18" />
          <text x="24" y="29" textAnchor="middle" style={num} stroke="none">
            V5
          </text>
        </>
      )}

      {icon === 'v7' && (
        <>
          <path d="M24 4 42 14v20L24 44 6 34V14z" fill="currentColor" fillOpacity="0.3" />
          <text x="24" y="29" textAnchor="middle" style={num} stroke="none">
            V7
          </text>
          <path d="M24 1v4M45 11l-3 2M3 11l3 2" strokeWidth={2} />
        </>
      )}

      {icon === 'hattrick' && (
        <>
          <path d="M13 8 6 21h5l-1 9 9-13h-5z" fill="currentColor" stroke="none" />
          <path d="M25 16 18 29h5l-1 9 9-13h-5z" fill="currentColor" stroke="none" />
          <path d="M37 8l-7 13h5l-1 9 9-13h-5z" fill="currentColor" stroke="none" />
          <path d="M6 42h36" strokeWidth={2.4} />
        </>
      )}

      {icon === 'nail' && (
        <>
          <path d="M14 8h20" strokeWidth={3.4} />
          <path d="M24 10v26" strokeWidth={3.4} />
          <path d="M24 34l-5 8 5-2 5 2z" fill="currentColor" />
          <path d="M18 17h12M18 23h12" strokeWidth={2} />
        </>
      )}

      {icon === 'streak' && (
        <>
          <path
            d="M24 5c3 7 11 10 11 20a11 11 0 0 1-22 0c0-5 3-8 5-11 1 4 3 5 5 5 0-6 0-10 1-14z"
            fill="currentColor"
            fillOpacity="0.25"
          />
          <path d="M24 22c1.5 3 5 4.5 5 8.5a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .5 1.8 1.5 2.2 2.5 2.2 0-2.5 0-4 0-5.7z" fill="currentColor" stroke="none" />
        </>
      )}

      {icon === 'fest' && (
        <>
          <path d="M24 4v8M24 36v8M4 24h8M36 24h8M10 10l6 6M32 32l6 6M38 10l-6 6M16 32l-6 6" strokeWidth={2.2} />
          <circle cx="24" cy="24" r="9" fill="currentColor" fillOpacity="0.25" />
          <text x="24" y="28" textAnchor="middle" style={{ ...num, fontSize: 13 }} stroke="none">
            10
          </text>
        </>
      )}

      {icon === 'night' && (
        <>
          <path d="M31 6a17 17 0 1 0 10 25A15 15 0 0 1 31 6z" fill="currentColor" fillOpacity="0.22" />
          <path d="M38 8l1.6 4.4L44 14l-4.4 1.6L38 20l-1.6-4.4L32 14l4.4-1.6z" fill="currentColor" stroke="none" />
          <path d="M12 38c3-2 6-2 9 0" strokeWidth={2.2} />
        </>
      )}

      {/* 兜底:一颗岩点 */}
      {!['first', 'bolt', 'ten', 'century', 'regular', 'local', 'v3', 'v5', 'v7', 'hattrick', 'nail', 'streak', 'fest', 'night'].includes(icon) && (
        <path d="M24 6 40 16v16L24 42 8 32V16z" />
      )}
    </svg>
  );
}
