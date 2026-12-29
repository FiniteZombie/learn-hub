import type { ThemeMode } from '../contract/index.ts';

export const THEME_STORAGE_KEY = 'learn-hub:theme-mode';

// Keep synchronized with --bg in src/app/styles.css and index.html pre-paint script.
export const THEME_COLORS = {
  dark: '#000000',
  light: '#f8fafc',
} as const;

export type ResolvedTheme = keyof typeof THEME_COLORS;

export function resolveTheme(mode: ThemeMode, prefersLight: boolean): ResolvedTheme {
  if (mode === 'system') {
    return prefersLight ? 'light' : 'dark';
  }
  return mode;
}

export function getSystemPrefersLight(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  } catch {
    return false;
  }
}

export function readStoredThemeMode(): ThemeMode | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function applyThemeToDocument(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode, getSystemPrefersLight());
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_COLORS[resolved]);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota or privacy-mode restrictions; IndexedDB remains canonical.
    }
  }
  return resolved;
}
