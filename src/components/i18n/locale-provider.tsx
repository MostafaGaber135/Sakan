'use client';

import { createContext, use, type ReactNode } from 'react';
import { DEFAULT_LOCALE, dictionaryFor, type Locale } from '@/lib/i18n';

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale() {
  return use(LocaleContext);
}

/** The strings for the person's language, for client components. */
export function useDictionary() {
  return dictionaryFor(useLocale());
}
