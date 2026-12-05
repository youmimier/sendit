import type { HoldColor } from '@/types';
import s from './colors.module.css';

// 岩点颜色 → 色块。与记录流里的色板保持同一套色值(那份在 features/log,窗口边界不互通,
// 所以这里自备一份;交接文档里建议主控上收到 ui/HoldDot)。
export const HOLD_COLORS: { key: HoldColor; label: string; cls: string }[] = [
  { key: 'green', label: '绿', cls: s.green },
  { key: 'orange', label: '橙', cls: s.orange },
  { key: 'blue', label: '蓝', cls: s.blue },
  { key: 'black', label: '黑', cls: s.black },
  { key: 'white', label: '白', cls: s.white },
  { key: 'pink', label: '粉', cls: s.pink },
  { key: 'yellow', label: '黄', cls: s.yellow },
  { key: 'purple', label: '紫', cls: s.purple },
  { key: 'red', label: '红', cls: s.red },
];

export function holdColorClass(c: HoldColor | undefined): string | undefined {
  return c ? HOLD_COLORS.find((x) => x.key === c)?.cls : undefined;
}

export function holdColorLabel(c: HoldColor | undefined): string | undefined {
  return c ? HOLD_COLORS.find((x) => x.key === c)?.label : undefined;
}
