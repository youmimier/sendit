import SegmentedControl, { type SegmentedLinkItem } from './SegmentedControl';

export type SubNavItem = SegmentedLinkItem;

export interface SubNavProps {
  items: SubNavItem[];
  label: string;
  active?: string;
  className?: string;
}

/** 兼容入口：内部转发至 V5 SegmentedControl。新页面请直接使用 SegmentedControl。 */
export default function SubNav({ items, label, active, className }: SubNavProps) {
  return <SegmentedControl items={items} active={active} label={label} className={className} />;
}
