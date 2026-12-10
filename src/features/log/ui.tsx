import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ClimbResult, Grade, HoldColor } from '@/types';
import { GRADES, gradeLabel } from '@/lib/grades';
import { cx } from '@/ui/cx';
import { haptic } from '@/ui/haptic';
import type { StatTone } from '@/ui/NumberStat';
import s from './ui.module.css';

export const APPLE_SHEET_CLASS = s.appleSheet;

export const p2 = (n: number) => String(n).padStart(2, '0');

export function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export const HOLD_COLORS: { key: HoldColor; label: string; cls?: string; swatch?: string }[] = [
  { key: 'green', label: '绿', cls: s.holdGreen },
  { key: 'orange', label: '橙', cls: s.holdOrange },
  { key: 'blue', label: '蓝', cls: s.holdBlue },
  { key: 'black', label: '黑', cls: s.holdBlack },
  { key: 'white', label: '白', cls: s.holdWhite },
  { key: 'pink', label: '粉', swatch: '#f472b6' },
  { key: 'yellow', label: '黄', swatch: '#facc15' },
  { key: 'purple', label: '紫', swatch: '#9333ea' },
  { key: 'red', label: '红', swatch: '#e5484d' },
];

export function holdColorCls(c: HoldColor | undefined): string | undefined {
  return HOLD_COLORS.find((x) => x.key === c)?.cls;
}

export function holdColorStyle(c: HoldColor | undefined): CSSProperties | undefined {
  const swatch = c ? HOLD_COLORS.find((x) => x.key === c)?.swatch : undefined;
  return swatch ? { background: swatch } : undefined;
}

export function holdColorLabel(c: HoldColor | undefined): string | undefined {
  return HOLD_COLORS.find((x) => x.key === c)?.label;
}

/* ===== Apple 风格柔滑圆角图标 ===== */

type IconProps = { size?: number; className?: string };

const icon = (path: ReactNode) =>
  function Icon({ size = 20, className }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {path}
      </svg>
    );
  };

export const BoltIcon = icon(<polygon points="13 2 4 14 11 14 10 22 20 9 13 9" fill="currentColor" stroke="none" />);
export const ChevronRightIcon = icon(<polyline points="9 6 15 12 9 18" />);
export const DotsIcon = icon(
  <>
    <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </>,
);
export const ArrowLeftIcon = icon(
  <>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="11 6 5 12 11 18" />
  </>,
);
export const PencilIcon = icon(
  <>
    <path d="M4 20h4L20 8l-4-4L4 16v4Z" />
    <line x1="14" y1="6" x2="18" y2="10" />
  </>,
);
export const ShareIcon = icon(
  <>
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="6" r="3" />
    <circle cx="18" cy="18" r="3" />
    <line x1="8.5" y1="10.5" x2="15.5" y2="7.5" />
    <line x1="8.5" y1="13.5" x2="15.5" y2="16.5" />
  </>,
);
export const TrashIcon = icon(
  <>
    <polyline points="4 7 20 7" />
    <path d="M9 7V4h6v3" />
    <path d="M6 7l1 13h10l1-13" />
  </>,
);
export const VideoIcon = icon(
  <>
    <rect x="3" y="6.5" width="13" height="11" rx="2.5" />
    <path d="M16 10.2 21 7.5v9l-5-2.7" />
  </>,
);
export const PlayIcon = icon(<polygon points="8 5.5 19 12 8 18.5" fill="currentColor" stroke="none" />);

/* ===== 领域组合 ===== */

export interface StatItem {
  label: string;
  value: ReactNode;
  accent?: StatTone;
}

/** 战绩格：纯净浮起白卡 + Apple Fitness tabular-nums 数字 */
export function StatGrid({ items, columns }: { items: StatItem[]; columns?: number }) {
  const cols = columns ?? Math.min(items.length, 4);
  return (
    <div className={s.statGrid} data-cols={cols} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map((it) => (
        <div key={it.label} className={s.statCell} data-tone={it.accent ?? 'paper'}>
          <span className={s.statVal}>{it.value}</span>
          <span className={s.statLabel}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

/** 难度选择：丝滑横向惯性滚动圆润药丸，选中弹出大香蕉金渐变 + 触感反馈 */
export function GradeChips({ value, onChange }: { value: Grade; onChange: (g: Grade) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const el = wrap?.querySelector<HTMLElement>(`[data-grade="${value}"]`);
    if (!wrap || !el) return;
    const left = el.offsetLeft - wrap.clientWidth / 2 + el.offsetWidth / 2;
    wrap.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [value]);

  return (
    <div className={cx(s.gradeChips, 'no-scrollbar')} ref={wrapRef} role="group" aria-label="难度">
      {GRADES.map((g) => {
        const selected = g === value;
        return (
          <button
            key={g}
            type="button"
            data-grade={g}
            aria-label={`难度 ${gradeLabel(g)}`}
            aria-pressed={selected}
            className={cx(s.gradeChip, selected && s.gradeChipSelected)}
            onClick={() => {
              haptic('light');
              onChange(g);
            }}
          >
            {gradeLabel(g)}
          </button>
        );
      })}
    </div>
  );
}

const RESULT_TAG_TEXT: Record<ClimbResult, string> = {
  send: '完攀',
  flash: 'FLASH',
  project: '未完成',
};

/** 结果语义软胶囊标签 */
export function ResultSticker({ result }: { result: ClimbResult; size?: 'sm' | 'md' }) {
  return (
    <span className={cx(s.resultTag, s[`result_${result}`])}>
      {RESULT_TAG_TEXT[result]}
    </span>
  );
}

export function HoldColorPicker({
  value,
  onChange,
}: {
  value: HoldColor | null;
  onChange: (c: HoldColor | null) => void;
}) {
  return (
    <div className={s.holdRow} role="group" aria-label="岩点颜色">
      <span className={s.holdLabel}>岩点</span>
      <div className={cx(s.holdSwatches, 'no-scrollbar')}>
        {HOLD_COLORS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-label={`岩点颜色 ${c.label}`}
            aria-pressed={value === c.key}
            className={cx(s.holdChip, value === c.key && s.holdChipOn)}
            onClick={() => {
              haptic('light');
              onChange(value === c.key ? null : c.key);
            }}
          >
            <span className={cx(s.holdDot, c.cls)} style={holdColorStyle(c.key)} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 撤销条：Apple 灵动岛风格悬浮深色毛玻璃胶囊；
 * 浮在录入面板上方，徽章解锁层打开时自动避让到 top（R3-D 安全网）。
 */
export function UndoToast({
  message,
  actionLabel = '撤销',
  onAction,
  bottom,
  top,
  extra,
  secondaryLabel,
  onSecondary,
}: {
  message: string;
  actionLabel?: string;
  onAction: () => void;
  bottom?: string;
  top?: string;
  extra?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const node = (
    <div className={s.toast} style={top ? { top } : { bottom }} role="status">
      <span className={s.toastText}>
        {message}
        {extra ? <em className={s.toastExtra}>{extra}</em> : null}
      </span>
      {secondaryLabel && onSecondary ? (
        <button
          type="button"
          className={s.toastSecondary}
          onClick={() => {
            haptic('light');
            onSecondary();
          }}
        >
          {secondaryLabel}
        </button>
      ) : null}
      <button
        type="button"
        className={s.toastAction}
        onClick={() => {
          haptic('medium');
          onAction();
        }}
      >
        {actionLabel}
      </button>
    </div>
  );
  return typeof document === 'undefined' ? node : createPortal(node, document.body);
}
