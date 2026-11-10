import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { dictionaryFor, LOCALE_COOKIE, parseLocale } from '@/lib/i18n';

export const getLocale = cache(async () => {
  const cookieStore = await cookies();
  return parseLocale(cookieStore.get(LOCALE_COOKIE)?.value);
});

export async function getDictionary() {
  return dictionaryFor(await getLocale());
}
