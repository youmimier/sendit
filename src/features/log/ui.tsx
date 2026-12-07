import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ClimbResult, Grade, HoldColor } from '@/types';
import { GRADES, gradeColor, gradeLabel, gradeTextColor, gradeTier } from '@/lib/grades';
import Chip from '@/ui/Chip';
import NumberStat from '@/ui/NumberStat';
import Sticker from '@/ui/Sticker';
import { cx } from '@/ui/cx';
import type { StatTone } from '@/ui/NumberStat';
import type { DraftResult } from './logic';
import s from './ui.module.css';

// W2 领域组件:组合 @/ui 原语,只保留记录流/历史特有的东西。
// 通用原语(Sheet / Button / Chip / Stepper / SegmentedResult / GradeBadge / Sticker / Toast)一律用 @/ui。

export const p2 = (n: number) => String(n).padStart(2, '0');

export function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export const HOLD_COLORS: { key: HoldColor; label: string; cls: string }[] = [
  { key: 'green', label: '绿', cls: s.holdGreen },
  { key: 'orange', label: '橙', cls: s.holdOrange },
  { key: 'blue', label: '蓝', cls: s.holdBlue },
  { key: 'black', label: '黑', cls: s.holdBlack },
  { key: 'white', label: '白', cls: s.holdWhite },
  { key: 'pink', label: '粉', cls: s.holdPink },
  { key: 'yellow', label: '黄', cls: s.holdYellow },
  { key: 'purple', label: '紫', cls: s.holdPurple },
  { key: 'red', label: '红', cls: s.holdRed },
];

export function holdColorCls(c: HoldColor | undefined): string | undefined {
  return HOLD_COLORS.find((x) => x.key === c)?.cls;
}

export function holdColorLabel(c: HoldColor | undefined): string | undefined {
  return HOLD_COLORS.find((x) => x.key === c)?.label;
}

/* ===== 图标(@/ui 暂无图标集,保留 W2 最小集) ===== */

type IconProps = { size?: number; className?: string };

const icon = (path: ReactNode) =>
  function Icon({ size = 20, className }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
        strokeWidth={2.6} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" className={className}>
        {path}
      </svg>
    );
  };

export const BoltIcon = icon(<polygon points="13 2 4 14 11 14 10 22 20 9 13 9" fill="currentColor" />);
export const ChevronRightIcon = icon(<polyline points="9 6 15 12 9 18" />);
export const DotsIcon = icon(<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>);
export const ArrowLeftIcon = icon(<><line x1="20" y1="12" x2="4" y2="12" /><polyline points="10 6 4 12 10 18" /></>);
export const PencilIcon = icon(<><path d="M4 20h4L20 8l-4-4L4 16v4Z" /><line x1="14" y1="6" x2="18" y2="10" /></>);
export const ShareIcon = icon(<><circle cx="6" cy="12" r="3" /><circle cx="18" cy="6" r="3" /><circle cx="18" cy="18" r="3" /><line x1="8.5" y1="10.5" x2="15.5" y2="7.5" /><line x1="8.5" y1="13.5" x2="15.5" y2="16.5" /></>);
export const TrashIcon = icon(<><polyline points="4 7 20 7" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></>);

/* ===== 领域组合 ===== */

export interface StatItem {
  label: string;
  value: ReactNode;
  accent?: StatTone;
}

/** 战绩格:官方 NumberStat 组成的等分格,带 W2 的分隔线外观。 */
export function StatGrid({ items, columns }: { items: StatItem[]; columns?: number }) {
  const cols = columns ?? Math.min(items.length, 4);
  return (
    <div className={s.statGrid} data-cols={cols} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map((it) => (
        <div key={it.label} className={s.statCell}>
          <NumberStat value={it.value} label={it.label} tone={it.accent ?? 'paper'} size="md" />
        </div>
      ))}
    </div>
  );
}

/** 难度选择:官方 Chip,选中的用 gradeColor 上色(契约 §7)。 */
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
        const tier = gradeTier(g);
        return (
          <Chip
            key={g}
            data-grade={g}
            aria-label={`难度 ${gradeLabel(g)}`}
            selected={selected}
            tone={tier === 'black' ? 'paper' : tier}
            className={cx(s.gradeChip, tier === 'black' && selected && s.gradeChipDark)}
            style={selected ? { background: gradeColor(g), color: gradeTextColor(g) } : undefined}
            onClick={() => onChange(g)}
          >
            {gradeLabel(g)}
          </Chip>
        );
      })}
    </div>
  );
}

const STICKER_TONE: Record<ClimbResult, 'neon' | 'orange' | 'paper'> = {
  send: 'neon',
  flash: 'orange',
  project: 'paper',
};

const STICKER_TEXT: Record<ClimbResult, string> = {
  send: 'SEND',
  flash: 'FLASH',
  project: 'PROJECT',
};

/** 结果贴纸:官方 Sticker + 结果文案。 */
export function ResultSticker({ result, size = 'sm' }: { result: ClimbResult; size?: 'sm' | 'md' }) {
  return (
    <Sticker
      tone={STICKER_TONE[result]}
      size={size}
      rotate={result === 'flash' ? 4 : result === 'send' ? -4 : -2}
    >
      {STICKER_TEXT[result]}
    </Sticker>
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
            onClick={() => onChange(value === c.key ? null : c.key)}
          >
            <span className={cx(s.holdDot, c.cls)} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 撤销条:@/ui/Toast 只有消息、没有行动按钮,所以撤销保留 W2 组合。
 * 视觉对齐官方 Toast(纸白 + 黑边 + 硬阴影),并在交接里提出给 Toast 加 action。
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
  /** 默认贴在底部;徽章解锁层打开时改用 top,避免盖住徽章内容 */
  bottom?: string;
  top?: string;
  extra?: string;
  /** 次级动作(比如「+ 拍下」),排在撤销左边 */
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  // portal 到 body:AppShell 的 <main> 是 z-index:1 的堆叠上下文,
  // 留在页面里再怎么调 z-index 也压不过 body 级的徽章解锁层(960)。
  const node = (
    <div className={s.toast} style={top ? { top } : { bottom }} role="status">
      <span className={s.toastText}>
        {message}
        {extra ? <em className={s.toastExtra}>{extra}</em> : null}
      </span>
      {secondaryLabel && onSecondary ? (
        <button type="button" className={s.toastSecondary} onClick={onSecondary}>
          {secondaryLabel}
        </button>
      ) : null}
      <button type="button" className={s.toastAction} onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
  return typeof document === 'undefined' ? node : createPortal(node, document.body);
}
