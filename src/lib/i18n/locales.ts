export const LOCALE_COOKIE = 'sakan-locale';

export const LOCALES = ['ar', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'ar';

export type Direction = 'rtl' | 'ltr';

const DIRECTIONS: Record<Locale, Direction> = { ar: 'rtl', en: 'ltr' };

/** Each language names itself, so people can find theirs whatever the page is in. */
export const LOCALE_NAMES: Record<Locale, string> = { ar: 'العربية', en: 'English' };

// Text keeps 0-9 in both languages so it copies, searches and exports cleanly; in Arabic the
// digits font in the root layout draws them as ٠-٩.
const INTL_LOCALES: Record<Locale, string> = { ar: 'ar-EG-u-nu-latn', en: 'en-GB' };

export function parseLocale(value: string | null | undefined): Locale {
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}

export function directionOf(locale: Locale): Direction {
  return DIRECTIONS[locale];
}

export function intlLocaleOf(locale: Locale) {
  return INTL_LOCALES[locale];
}
