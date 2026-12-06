// 设计系统出口 —— W1 维护。API 稳定后只增不改,破坏性改动需先通知主控。
// 用法:import { Button, Card, GradeBadge } from '@/ui';
export { cx } from './cx';
export { default as Button } from './Button';
export type { ButtonProps, ButtonVariant, ButtonSize, ShadowTone } from './Button';

export { default as Chip } from './Chip';
export type { ChipProps, ChipTone } from './Chip';

export { default as Sticker } from './Sticker';
export type { StickerProps, StickerTone } from './Sticker';

export { default as Tape } from './Tape';
export type { TapeProps, TapeTone } from './Tape';

export { default as TornEdge } from './TornEdge';
export type { TornEdgeProps } from './TornEdge';

export { default as Scribble } from './Scribble';
export type { ScribbleProps, ScribbleKind } from './Scribble';

export { default as HoldIcon, HOLD_SHAPES } from './HoldIcon';
export type { HoldIconProps, HoldShape } from './HoldIcon';

export { default as GradeBadge } from './GradeBadge';
export type { GradeBadgeProps } from './GradeBadge';

export { default as Card } from './Card';
export type { CardProps, CardTone } from './Card';

export { default as Stepper } from './Stepper';
export type { StepperProps } from './Stepper';

export { default as SegmentedResult } from './SegmentedResult';
export type { SegmentedResultProps } from './SegmentedResult';

export { default as Sheet } from './Sheet';
export type { SheetProps } from './Sheet';

export { ToastProvider, useToast } from './Toast';
export type { ToastOptions, ToastTone } from './Toast';

export { default as ConfirmDialog } from './ConfirmDialog';
export type { ConfirmDialogProps } from './ConfirmDialog';

export { default as NumberStat } from './NumberStat';
export type { NumberStatProps, StatTone } from './NumberStat';

export { default as Marquee } from './Marquee';
export type { MarqueeProps, MarqueeTone } from './Marquee';

export { default as TabBar } from './TabBar';
export type { TabBarProps, TabItem } from './TabBar';
