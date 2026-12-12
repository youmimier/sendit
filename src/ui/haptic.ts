import { playUiSound, type UiSoundKind } from '@/lib/sound';

/**
 * 触觉 + Apple iOS 风格微交互点击音效统一入口。
 * - 支持振动的设备（Android）同时触发物理 Taptic 振动；
 * - 包括 iOS Safari / 桌面端在内的所有设备同步播放对标 iOS 18 的清脆 Web Audio 微音效（可在设置中一键静音）。
 */
export type HapticKind = UiSoundKind;

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 7,
  tick: 5,
  medium: 13,
  success: [10, 36, 18],
  heavy: 22,
};

export function haptic(kind: HapticKind = 'light'): void {
  playUiSound(kind);
  if (typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[kind]);
    }
  } catch {
    // 忽略浏览器权限策略拒绝
  }
}
