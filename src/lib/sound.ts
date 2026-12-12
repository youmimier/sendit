import { useEffect, useState } from 'react';

export type UiSoundKind = 'light' | 'tick' | 'medium' | 'success' | 'heavy';

const SOUND_KEY = 'sendit.sound.v1';
const SOUND_EVENT = 'sendit:sound-changed';
const DEBOUNCE_MS = 22;

type AudioCtxCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
let unlockBound = false;
let lastPlayedAt = 0;
let lastPlayedKind: UiSoundKind | null = null;

function getAudioCtxCtor(): AudioCtxCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioCtxCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

function ensureAudioContext(): AudioContext | null {
  if (sharedCtx && sharedCtx.state !== 'closed') {
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => undefined);
    }
    return sharedCtx;
  }
  const Ctor = getAudioCtxCtor();
  if (!Ctor) return null;
  try {
    sharedCtx = new Ctor();
    sharedNoiseBuf = null;
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => undefined);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuf;
  }
  try {
    const length = Math.max(64, Math.floor(ctx.sampleRate * 0.014));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      // 指数包络预衰减白噪，避免起止爆音
      const env = Math.pow(1 - i / length, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    sharedNoiseBuf = buf;
    return buf;
  } catch {
    return null;
  }
}

/** 读取用户点击音效开关（默认开启，对标 iOS 轻脆触控反馈） */
export function readSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** 写入用户点击音效开关并广播给所有订阅组件 */
export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new Event(SOUND_EVENT));
}

/** React Hook：响应式订阅点击音效开关 */
export function useSoundEnabled(): {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
  toggle: () => void;
} {
  const [enabled, setEnabledState] = useState<boolean>(() => readSoundEnabled());

  useEffect(() => {
    const sync = () => setEnabledState(readSoundEnabled());
    window.addEventListener(SOUND_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SOUND_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setEnabled = (next: boolean) => {
    setSoundEnabled(next);
    setEnabledState(next);
  };

  return {
    enabled,
    setEnabled,
    toggle: () => setEnabled(!enabled),
  };
}

/**
 * 首次交互预解锁 Web Audio（针对 iOS Safari 音频上下文首帧唤醒，确保第一次点击即刻清脆响应）
 */
export function initSoundUnlock(): void {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    if (!readSoundEnabled()) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true, capture: true, passive: true });
  window.addEventListener('touchstart', unlock, { once: true, capture: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true, capture: true, passive: true });
}

/** 瞬态滤波噪声点缀：还原 Apple Tock / 滚轮机械清脆感 */
function triggerClickTransient(
  ctx: AudioContext,
  now: number,
  freqHz: number,
  q: number,
  gainPeak: number,
  durationSec: number,
): void {
  const buf = getNoiseBuffer(ctx);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freqHz, now);
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  src.start(now);
  src.stop(now + durationSec + 0.004);
}

/** 播放单个平滑包络纯音（无起止爆音） */
function triggerTone(
  ctx: AudioContext,
  startAt: number,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    gainPeak: number;
    attackSec?: number;
    decaySec: number;
  },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, startAt);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, startAt + opts.decaySec);
  }

  const attack = opts.attackSec ?? 0.0025;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + opts.decaySec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + opts.decaySec + 0.01);
}

/**
 * 播放对标 Apple iOS 系统的微交互点击音效（纯 Web Audio 实时物理建模，0 外链资源、0 延迟）。
 * @param kind 音效层级
 * @param force 试听模式下可强制试播
 */
export function playUiSound(kind: UiSoundKind = 'light', force = false): boolean {
  if (!force && !readSoundEnabled()) return false;
  const nowMs = Date.now();
  if (!force && lastPlayedKind === kind && nowMs - lastPlayedAt < DEBOUNCE_MS) {
    return false;
  }
  lastPlayedAt = nowMs;
  lastPlayedKind = kind;

  const ctx = ensureAudioContext();
  if (!ctx) return false;

  try {
    const t = ctx.currentTime;
    switch (kind) {
      case 'light':
        // iOS Tock：清脆克制的微瓷/磨砂玻璃轻点感（15ms）
        triggerTone(ctx, t, {
          type: 'sine',
          freqStart: 1580,
          freqEnd: 620,
          gainPeak: 0.055,
          attackSec: 0.0015,
          decaySec: 0.015,
        });
        triggerClickTransient(ctx, t, 2450, 2.4, 0.085, 0.009);
        break;

      case 'tick':
        // iOS Picker Wheel Tick：极短清脆的滚轮/步进器刻度声（10ms）
        triggerTone(ctx, t, {
          type: 'sine',
          freqStart: 2250,
          freqEnd: 980,
          gainPeak: 0.042,
          attackSec: 0.001,
          decaySec: 0.01,
        });
        triggerClickTransient(ctx, t, 3100, 3.2, 0.068, 0.006);
        break;

      case 'medium':
        // iOS Primary Action Pop：温润有力的主按钮确认弹感（28ms）
        triggerTone(ctx, t, {
          type: 'sine',
          freqStart: 560,
          freqEnd: 185,
          gainPeak: 0.11,
          attackSec: 0.002,
          decaySec: 0.028,
        });
        triggerClickTransient(ctx, t, 1850, 1.9, 0.08, 0.011);
        break;

      case 'success':
        // Apple Pay / Fitness 达标双音清铃（G5 -> C6 晶莹上扬泛音）
        triggerTone(ctx, t, {
          type: 'sine',
          freqStart: 783.99,
          gainPeak: 0.082,
          attackSec: 0.004,
          decaySec: 0.16,
        });
        triggerTone(ctx, t, {
          type: 'sine',
          freqStart: 1567.98,
          gainPeak: 0.022,
          attackSec: 0.004,
          decaySec: 0.11,
        });
        triggerTone(ctx, t + 0.068, {
          type: 'sine',
          freqStart: 1046.5,
          gainPeak: 0.095,
          attackSec: 0.004,
          decaySec: 0.23,
        });
        triggerTone(ctx, t + 0.068, {
          type: 'sine',
          freqStart: 2093.0,
          gainPeak: 0.026,
          attackSec: 0.004,
          decaySec: 0.15,
        });
        break;

      case 'heavy':
        // iOS Destructive / Firm Thud：沉稳低频重击反馈（42ms）
        triggerTone(ctx, t, {
          type: 'triangle',
          freqStart: 185,
          freqEnd: 68,
          gainPeak: 0.125,
          attackSec: 0.0025,
          decaySec: 0.042,
        });
        triggerClickTransient(ctx, t, 980, 1.4, 0.065, 0.014);
        break;
    }
    return true;
  } catch {
    return false;
  }
}

/** 仅供单元测试重置模块内部单例状态 */
export function __resetSoundForTest(): void {
  sharedCtx = null;
  sharedNoiseBuf = null;
  unlockBound = false;
  lastPlayedAt = 0;
  lastPlayedKind = null;
}
