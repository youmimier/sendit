import { useEffect, useRef, type ReactNode } from 'react';
import type { ClimbResult, Grade, HoldColor } from '@/types';
import { GRADES, gradeColor, gradeLabel, gradeTextColor, gradeTier } from '@/lib/grades';
import { attemptsBounds, RESULT_LABEL, type DraftResult } from './logic';
import s from './ui.module.css';

// ⚠️ W2 私有简版 UI 原语 —— W1 的 src/ui/ 合并后整体替换为正式原语。
// 只实现 W2 需要的交互语义与最小视觉,不复用、不导出到 ui/。

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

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

/* ===== 图标(轻量内联 SVG) ===== */

type IconProps = { size?: number; className?: string };

const icon = (path: ReactNode) =>
  function Icon({ size = 20, className }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
        strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        {path}
      </svg>
    );
  };

export const CheckIcon = icon(<polyline points="4 13 9 18 20 6" />);
export const BoltIcon = icon(<polygon points="13 2 4 14 11 14 10 22 20 9 13 9" />);
export const CrossIcon = icon(<><line x1="5" y1="5" x2="19" y2="19" /><line x1="19" y1="5" x2="5" y2="19" /></>);
export const PlusIcon = icon(<><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>);
export const MinusIcon = icon(<line x1="5" y1="12" x2="19" y2="12" />);
export const ChevronDownIcon = icon(<polyline points="6 9 12 15 18 9" />);
export const ChevronRightIcon = icon(<polyline points="9 6 15 12 9 18" />);
export const ArrowLeftIcon = icon(<><line x1="20" y1="12" x2="4" y2="12" /><polyline points="10 6 4 12 10 18" /></>);
export const TrashIcon = icon(<><polyline points="4 7 20 7" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></>);
export const CloseIcon = icon(<><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></>);
export const PencilIcon = icon(<><path d="M4 20h4L20 8l-4-4L4 16v4Z" /><line x1="14" y1="6" x2="18" y2="10" /></>);
export const ShareIcon = icon(<><circle cx="6" cy="12" r="3" /><circle cx="18" cy="6" r="3" /><circle cx="18" cy="18" r="3" /><line x1="8.5" y1="10.5" x2="15.5" y2="7.5" /><line x1="8.5" y1="13.5" x2="15.5" y2="16.5" /></>);
export const ClockIcon = icon(<><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 16 14" /></>);
export const LockIcon = icon(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const DotsIcon = icon(<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>);

/* ===== 展示原子 ===== */

export function GradeBadge({ grade, size = 'md', muted }: { grade: Grade; size?: 'sm' | 'md' | 'lg'; muted?: boolean }) {
  return (
    <span
      className={cx(s.gradeBadge, s[`grade_${size}`], gradeTier(grade) === 'black' && s.gradeDark, muted && s.muted)}
      style={{ background: gradeColor(grade), color: gradeTextColor(grade) }}
    >
      {gradeLabel(grade)}
    </span>
  );
}

export function ResultSticker({ result, size = 'md' }: { result: ClimbResult; size?: 'sm' | 'md' }) {
  return <span className={cx(s.sticker, s[`sticker_${result}`], s[`sticker_${size}`])}>{RESULT_LABEL[result]}</span>;
}

export interface StatItem {
  label: string;
  value: ReactNode;
  accent?: 'neon' | 'orange' | 'blue' | 'paper';
}

export function StatGrid({ items, columns }: { items: StatItem[]; columns?: number }) {
  const cols = columns ?? Math.min(items.length, 4);
  return (
    <div className={s.statGrid} data-cols={cols} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {items.map((it) => (
        <div key={it.label} className={s.statCell}>
          <span className={cx(s.statValue, it.accent && s[`accent_${it.accent}`])}>{it.value}</span>
          <span className={s.statLabel}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ===== 录入控件 ===== */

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
    <div className={s.gradeChips} ref={wrapRef} role="group" aria-label="难度">
      {GRADES.map((g) => {
        const active = g === value;
        return (
          <button
            key={g}
            type="button"
            data-grade={g}
            aria-pressed={active}
            aria-label={`难度 ${gradeLabel(g)}`}
            className={cx(s.gradeChip, active && s.gradeChipOn, gradeTier(g) === 'black' && s.gradeChipDark)}
            style={{ background: gradeColor(g), color: gradeTextColor(g) }}
            onClick={() => onChange(g)}
          >
            {gradeLabel(g)}
          </button>
        );
      })}
    </div>
  );
}

const RESULT_OPTIONS: { key: ClimbResult; icon: ReactNode; hint: string }[] = [
  { key: 'send', icon: <CheckIcon size={22} />, hint: '磨了几把,上去了' },
  { key: 'flash', icon: <BoltIcon size={22} />, hint: '第一把就完攀' },
  { key: 'project', icon: <CrossIcon size={20} />, hint: '还在磨' },
];

export function SegmentedResult({ value, onChange }: { value: DraftResult; onChange: (r: ClimbResult) => void }) {
  return (
    <div className={s.segmented} role="group" aria-label="这次的结果">
      {RESULT_OPTIONS.map((o) => {
        const active = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={active}
            aria-label={`${RESULT_LABEL[o.key]}:${o.hint}`}
            className={cx(s.segment, s[`segment_${o.key}`], active && s.segmentOn)}
            onClick={() => onChange(o.key)}
          >
            <span className={s.segmentIcon}>{o.icon}</span>
            <span className={s.segmentLabel}>{RESULT_LABEL[o.key]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AttemptsStepper({
  result,
  attempts,
  onStep,
}: {
  result: DraftResult;
  attempts: number;
  onStep: (delta: number) => void;
}) {
  const locked = result === 'flash';
  const { min, max } = attemptsBounds(result);
  return (
    <div className={cx(s.stepper, locked && s.stepperLocked)}>
      <button
        type="button"
        className={s.stepBtn}
        aria-label="减少尝试次数"
        disabled={locked || attempts <= min}
        onClick={() => onStep(-1)}
      >
        <MinusIcon size={18} />
      </button>
      <div className={s.stepValue} aria-live="polite">
        <span className={s.stepNum}>{attempts}</span>
        <span className={s.stepLabel}>{locked ? '锁 1 次' : '次尝试'}</span>
      </div>
      <button
        type="button"
        className={s.stepBtn}
        aria-label="增加尝试次数"
        disabled={locked || attempts >= max}
        onClick={() => onStep(1)}
      >
        <PlusIcon size={18} />
      </button>
    </div>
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
      <div className={s.holdSwatches}>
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

/* ===== 弹层 ===== */

export function Sheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={s.overlay}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={s.sheet} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.grabber} aria-hidden="true" />
        <header className={s.sheetHead}>
          <div>
            <h2 className={s.sheetTitle}>{title}</h2>
            {subtitle ? <p className={s.sheetSub}>{subtitle}</p> : null}
          </div>
          <button type="button" className={s.iconBtn} onClick={onClose} aria-label="关闭">
            <CloseIcon size={20} />
          </button>
        </header>
        <div className={s.sheetBody}>{children}</div>
        {footer ? <div className={s.sheetFoot}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function UndoToast({
  message,
  actionLabel = '撤销',
  onAction,
  bottom,
  extra,
}: {
  message: string;
  actionLabel?: string;
  onAction: () => void;
  /** 直接作为 CSS bottom 值传入(可含 calc/var) */
  bottom: string;
  extra?: string;
}) {
  return (
    <div className={s.toast} style={{ bottom }} role="status">
      <span className={s.toastText}>
        {message}
        {extra ? <em className={s.toastExtra}>{extra}</em> : null}
      </span>
      <button type="button" className={s.toastAction} onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}
