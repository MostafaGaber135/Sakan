// The colour theme a user picks: light, dark, or follow the operating system.
// The choice lives in a cookie; `system` is resolved in the browser before the first paint.
export const THEME_COOKIE = 'sakan-theme';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export function parseThemePreference(value: string | undefined): ThemePreference {
  return THEME_PREFERENCES.find((theme) => theme === value) ?? 'system';
}

// Runs inline in <head>: picks the OS theme only when the server left data-theme unset.
export const SYSTEM_THEME_SCRIPT = `(function(){var d=document.documentElement;if(!d.dataset.theme){d.dataset.theme=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}})();`;
