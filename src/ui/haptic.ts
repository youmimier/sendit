/** 轻触觉反馈封装（不支持振动或 SSR 环境下安全静默）。 */
export type HapticKind = 'light' | 'medium' | 'success' | 'heavy';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 7,
  medium: 13,
  success: [10, 36, 18],
  heavy: 22,
};

export function haptic(kind: HapticKind = 'light'): void {
  if (typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[kind]);
    }
  } catch {
    // 忽略浏览器权限策略拒绝
  }
}
