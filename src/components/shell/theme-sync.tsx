'use client';

import { useEffect } from 'react';
import type { ThemePreference } from '@/lib/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

// Keeps <html data-theme> in step with the saved preference, and with the OS while it is "system".
export function ThemeSync({ preference }: { preference: ThemePreference }) {
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const apply = () => {
      const theme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
      document.documentElement.dataset.theme = theme;
    };

    apply();
    if (preference !== 'system') {
      return;
    }
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  return null;
}
