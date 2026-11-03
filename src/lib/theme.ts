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

export const SYSTEM_THEME_SCRIPT = `(function(){var d=document.documentElement;if(!d.dataset.theme){d.dataset.theme=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}})();`;
