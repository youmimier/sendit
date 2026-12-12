// 设计系统出口 —— V5-0 统一维护。
// V5 日常页请使用 §2.5 标准组件；Sticker / Tape / TornEdge / Scribble / Marquee 仅用于高光时刻或旧页兼容。
export { cx } from './cx';

// ---- V5 标准组件（§2.5） ----
export { default as PageHeader } from './PageHeader';
export type { PageHeaderProps } from './PageHeader';

export { default as StickyGlassBar } from './StickyGlassBar';
export type { StickyGlassBarProps } from './StickyGlassBar';

export { default as SectionHeader } from './SectionHeader';
export type { SectionHeaderProps } from './SectionHeader';

export { default as Card } from './Card';
export type { CardProps, CardVariant, CardTone } from './Card';

export { default as ListRow } from './ListRow';
export type { ListRowProps } from './ListRow';

export { default as StatTile } from './StatTile';
export type { StatTileProps, StatTileTone } from './StatTile';

export { default as EmptyState } from './EmptyState';
export type { EmptyStateProps } from './EmptyState';

export { default as Button } from './Button';
export type { ButtonProps, ButtonVariant, ButtonSize, ShadowTone } from './Button';

export { default as Chip } from './Chip';
export type { ChipProps, ChipTone, ChipSurface } from './Chip';

export { default as SegmentedControl } from './SegmentedControl';
export type {
  SegmentedControlProps,
  SegmentedOption,
  SegmentedLinkItem,
  SegmentedValueProps,
  SegmentedLinkProps,
} from './SegmentedControl';

export { default as Sheet } from './Sheet';
export type { SheetProps, SheetSurface } from './Sheet';

export { ToastProvider, useToast } from './Toast';
export type { ToastOptions, ToastTone } from './Toast';

export { default as Disclosure } from './Disclosure';
export type { DisclosureProps } from './Disclosure';

// ---- 领域通用与兼容导出 ----
export { default as TabBar } from './TabBar';
export type { TabBarProps, TabItem } from './TabBar';

export { default as SubNav } from './SubNav';
export type { SubNavProps, SubNavItem } from './SubNav';

export { default as ConfirmDialog } from './ConfirmDialog';
export type { ConfirmDialogProps } from './ConfirmDialog';

export { default as GradeBadge } from './GradeBadge';
export type { GradeBadgeProps } from './GradeBadge';

export { default as HoldIcon, HOLD_SHAPES } from './HoldIcon';
export type { HoldIconProps, HoldShape } from './HoldIcon';

export { default as Stepper } from './Stepper';
export type { StepperProps } from './Stepper';

export { default as SegmentedResult } from './SegmentedResult';
export type { SegmentedResultProps } from './SegmentedResult';

export { default as NumberStat } from './NumberStat';
export type { NumberStatProps, StatTone } from './NumberStat';

// ---- 高光时刻专用装饰（日常页禁止引用） ----
export { default as Sticker } from './Sticker';
export type { StickerProps, StickerTone } from './Sticker';

export { default as Tape } from './Tape';
export type { TapeProps, TapeTone } from './Tape';

export { default as TornEdge } from './TornEdge';
export type { TornEdgeProps } from './TornEdge';

export { default as Scribble } from './Scribble';
export type { ScribbleProps, ScribbleKind } from './Scribble';

export { default as Marquee } from './Marquee';
export type { MarqueeProps, MarqueeTone } from './Marquee';

export { BigBananaMark, BigBananaHeroArt, BigBananaSpark } from './BananaArt';
export type { BananaArtProps } from './BananaArt';
export { haptic } from './haptic';
export type { HapticKind } from './haptic';

export {
  ClimberBanana,
  WarriorBanana,
  BabyBanana,
  BuddyBananas,
  BananaClimbLogo,
} from './BananaMascots';
export type { MascotProps, BananaClimbLogoProps } from './BananaMascots';

export {
  SportMascot,
  SPORT_MASCOT_NAMES,
  RunnerCheetah,
  FitnessBear,
  CyclistFox,
  HikerGoat,
  SwimmerOtter,
} from './SportMascots';
export type { SportMascotProps } from './SportMascots';
