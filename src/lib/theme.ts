import { useEffect, useState } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const THEME_KEY = 'sendit.theme.v1';
const THEME_EVENT = 'sendit:theme-changed';

export function readThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#0F0F12' : '#F5F4F0');
    }
  }
  return resolved;
}

export function setThemeMode(mode: ThemeMode): ResolvedTheme {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // ignore
    }
  }
  const resolved = applyTheme(mode);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(THEME_EVENT));
  }
  return resolved;
}

let mediaBound = false;

/** 应用启动时尽早初始化主题，并监听系统深浅色切换 */
export function initTheme(): ResolvedTheme {
  const mode = readThemeMode();
  const resolved = applyTheme(mode);
  if (typeof window !== 'undefined' && !mediaBound && typeof window.matchMedia === 'function') {
    mediaBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (readThemeMode() === 'system') {
        applyTheme('system');
        window.dispatchEvent(new Event(THEME_EVENT));
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
  return resolved;
}

export function useThemeMode(): {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (next: ThemeMode) => void;
  toggleDark: () => void;
} {
  const [mode, setModeState] = useState<ThemeMode>(() => readThemeMode());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(readThemeMode()));

  useEffect(() => {
    const sync = () => {
      const m = readThemeMode();
      setModeState(m);
      setResolved(resolveTheme(m));
    };
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setMode = (next: ThemeMode) => {
    const r = setThemeMode(next);
    setModeState(next);
    setResolved(r);
  };

  const toggleDark = () => {
    setMode(resolved === 'dark' ? 'light' : 'dark');
  };

  return { mode, resolved, setMode, toggleDark };
}
