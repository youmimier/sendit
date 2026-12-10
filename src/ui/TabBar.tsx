import SegmentedControl, { type SegmentedLinkItem } from './SegmentedControl';

export type TabItem = SegmentedLinkItem;

export interface TabBarProps {
  items: TabItem[];
  /** 当前高亮的路径 */
  active: string;
  label: string;
  className?: string;
}

/** 兼容入口：内部转发至 V5 SegmentedControl。新页面请直接使用 SegmentedControl。 */
export default function TabBar({ items, active, label, className }: TabBarProps) {
  return <SegmentedControl items={items} active={active} label={label} className={className} />;
}
