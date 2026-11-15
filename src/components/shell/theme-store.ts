'use client';

import { useSyncExternalStore } from 'react';
import { HOME_PATH } from '@/lib/paths';
import { THEME_COOKIE, type ThemePreference } from '@/lib/theme';
import { SECONDS_PER_DAY } from '@/lib/time';

const THEME_COOKIE_MAX_AGE = 365 * SECONDS_PER_DAY;

/**
 * The theme picked in this tab. A pick shows at once and is saved in a cookie straight from the
 * browser, so nothing waits for the server.
 */
let picked: ThemePreference | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows the theme now and remembers it for the next visit; the server only reads the cookie. */
export function pickTheme(theme: ThemePreference) {
  picked = theme;
  listeners.forEach((listener) => listener());
  document.cookie = `${THEME_COOKIE}=${theme}; path=${HOME_PATH}; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
}

/** The theme to show: the one picked in this tab, else the saved one the server sent. */
export function useThemePreference(saved: ThemePreference) {
  return useSyncExternalStore(
    subscribe,
    () => picked ?? saved,
    () => saved,
  );
}
