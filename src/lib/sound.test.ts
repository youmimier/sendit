import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetSoundForTest,
  playUiSound,
  readSoundEnabled,
  setSoundEnabled,
  type UiSoundKind,
} from './sound';

function createMockAudioContext() {
  const startedOscs: Array<{ freq: number; type: string }> = [];
  const startedNoise: number[] = [];

  class MockAudioContext {
    state: AudioContextState = 'running';
    sampleRate = 44100;
    currentTime = 1.0;
    destination = {} as AudioDestinationNode;

    resume = vi.fn(() => Promise.resolve());

    createBuffer(_ch: number, len: number, sr: number) {
      const data = new Float32Array(len);
      return {
        sampleRate: sr,
        getChannelData: () => data,
      } as unknown as AudioBuffer;
    }

    createBufferSource() {
      return {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn((t: number) => startedNoise.push(t)),
        stop: vi.fn(),
      } as unknown as AudioBufferSourceNode;
    }

    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      } as unknown as BiquadFilterNode;
    }

    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      } as unknown as GainNode;
    }

    createOscillator() {
      let type: OscillatorType = 'sine';
      const osc = {
        get type() {
          return type;
        },
        set type(v: OscillatorType) {
          type = v;
        },
        frequency: {
          setValueAtTime: vi.fn((f: number) => {
            startedOscs.push({ freq: f, type });
          }),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      return osc as unknown as OscillatorNode;
    }
  }

  return { MockAudioContext, startedOscs, startedNoise };
}

describe('Apple iOS 点击音效引擎 (sound.ts)', () => {
  const store = new Map<string, string>();
  const origWindow = globalThis.window;

  beforeEach(() => {
    __resetSoundForTest();
    store.clear();
    const { MockAudioContext } = createMockAudioContext();
    const listeners = new Map<string, Set<EventListener>>();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        AudioContext: MockAudioContext,
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
        },
        dispatchEvent: (ev: Event) => {
          listeners.get(ev.type)?.forEach((fn) => fn(ev));
          return true;
        },
        addEventListener: (t: string, fn: EventListener) => {
          const set = listeners.get(t) ?? new Set();
          set.add(fn);
          listeners.set(t, set);
        },
        removeEventListener: (t: string, fn: EventListener) => {
          listeners.get(t)?.delete(fn);
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: origWindow,
    });
  });

  it('默认开启点击音效，并支持持久化静音切换', () => {
    expect(readSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(readSoundEnabled()).toBe(false);
    expect(playUiSound('light')).toBe(false);

    // 试听 force=true 在静音下也能试播
    expect(playUiSound('success', true)).toBe(true);

    setSoundEnabled(true);
    expect(readSoundEnabled()).toBe(true);
  });

  it('5 种 Apple 风格微交互音效均能安全合成播放，且支持高频防连击去抖', () => {
    const kinds: UiSoundKind[] = ['light', 'tick', 'medium', 'success', 'heavy'];
    for (const k of kinds) {
      expect(playUiSound(k)).toBe(true);
    }
    // 同一音效在 22ms 内连击会被去抖避免爆音叠音
    expect(playUiSound('heavy')).toBe(false);
  });
});
