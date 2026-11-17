'use client';

import { useSyncExternalStore } from 'react';
import { HOME_PATH } from '@/lib/paths';
import { THEME_COOKIE, type ThemePreference } from '@/lib/theme';
import { SECONDS_PER_DAY } from '@/lib/time';

const THEME_COOKIE_MAX_AGE = 365 * SECONDS_PER_DAY;

/**
 * The theme shows at once and is saved in a cookie from the browser, so nothing waits on the
 * server.
 */
let picked: ThemePreference | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pickTheme(theme: ThemePreference) {
  picked = theme;
  listeners.forEach((listener) => listener());
  document.cookie = `${THEME_COOKIE}=${theme}; path=${HOME_PATH}; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
}

export function useThemePreference(saved: ThemePreference) {
  return useSyncExternalStore(
    subscribe,
    () => picked ?? saved,
    () => saved,
  );
}
