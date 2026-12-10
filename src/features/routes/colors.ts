import type { CSSProperties } from 'react';
import type { HoldColor } from '@/types';
import s from './colors.module.css';

// 岩点颜色 → 色块（绿/橙/蓝/黑/白走语义 token 类，粉/黄/紫/红为真实岩点物色由数据样式映射）
export const HOLD_COLORS: { key: HoldColor; label: string; cls?: string; swatch?: string }[] = [
  { key: 'green', label: '绿', cls: s.green },
  { key: 'orange', label: '橙', cls: s.orange },
  { key: 'blue', label: '蓝', cls: s.blue },
  { key: 'black', label: '黑', cls: s.black },
  { key: 'white', label: '白', cls: s.white },
  { key: 'pink', label: '粉', swatch: '#ff7bd5' },
  { key: 'yellow', label: '黄', swatch: '#ffd400' },
  { key: 'purple', label: '紫', swatch: '#8b5cf6' },
  { key: 'red', label: '红', swatch: '#e11d2e' },
];

export function holdColorClass(c: HoldColor | undefined): string | undefined {
  return c ? HOLD_COLORS.find((x) => x.key === c)?.cls : undefined;
}

export function holdColorStyle(c: HoldColor | undefined): CSSProperties | undefined {
  const swatch = c ? HOLD_COLORS.find((x) => x.key === c)?.swatch : undefined;
  return swatch ? { background: swatch } : undefined;
}

export function holdColorLabel(c: HoldColor | undefined): string | undefined {
  return c ? HOLD_COLORS.find((x) => x.key === c)?.label : undefined;
}
