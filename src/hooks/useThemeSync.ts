import { useEffect, useState } from 'react';
import type { ThemeMode } from '../types';

export function useThemeSync(themeMode: ThemeMode, reducedMotion: boolean) {
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark')
        ? 'dark'
        : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem('becoming-theme', themeMode);
    } catch {
      // ignore storage failure
    }

    const mql = window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

    const apply = () => {
      const dark =
        themeMode === 'dark' || (themeMode === 'system' && Boolean(mql?.matches));
      const root = document.documentElement;
      if (!reducedMotion) {
        root.classList.add('theme-transition');
        window.setTimeout(() => root.classList.remove('theme-transition'), 240);
      }
      if (dark) {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', dark ? '#111713' : '#F7F6F0');
      }
      setResolvedTheme(dark ? 'dark' : 'light');
    };

    apply();
    if (mql) {
      mql.addEventListener('change', apply);
      return () => mql.removeEventListener('change', apply);
    }
    return undefined;
  }, [themeMode, reducedMotion]);

  return resolvedTheme;
}
