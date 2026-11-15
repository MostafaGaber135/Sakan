'use client';

import { useEffect } from 'react';
import type { ThemePreference } from '@/lib/theme';
import { useThemePreference } from './theme-store';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Keeps the page's colours on the chosen theme, following the device when it is "system". */
export function ThemeSync({ preference }: { preference: ThemePreference }) {
  const current = useThemePreference(preference);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const apply = () => {
      const theme = current === 'system' ? (media.matches ? 'dark' : 'light') : current;
      document.documentElement.dataset.theme = theme;
    };

    apply();
    if (current !== 'system') {
      return;
    }
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [current]);

  return null;
}
