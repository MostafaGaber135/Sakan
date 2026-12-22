'use client';

import { useTransition } from 'react';
import { Languages } from 'lucide-react';
import { LOCALE_NAMES, LOCALES } from '@/lib/i18n';
import { setLocaleAction } from '@/server/actions/locale';
import { useDictionary, useLocale } from './locale-provider';

/** Offers the other language, for pages a visitor can read without signing in. */
export function LanguageSwitch() {
  const [pending, startTransition] = useTransition();
  const dictionary = useDictionary();
  const current = useLocale();
  const other = LOCALES.find((locale) => locale !== current) ?? current;

  return (
    <button
      type="button"
      lang={other}
      aria-label={`${dictionary.accountMenu.language}: ${LOCALE_NAMES[other]}`}
      disabled={pending}
      onClick={() => startTransition(() => setLocaleAction(other))}
      className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-sm text-text-2 hover:bg-surface-2 hover:text-text disabled:opacity-60"
    >
      <Languages aria-hidden className="size-4" />
      {LOCALE_NAMES[other]}
    </button>
  );
}
