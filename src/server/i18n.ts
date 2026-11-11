import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { dictionaryFor, LOCALE_COOKIE } from '@/lib/i18n';
import { negotiateLocale } from '@/lib/i18n/negotiate';

// Vercel sets this on every request; it is absent in local development.
const COUNTRY_HEADER = 'x-vercel-ip-country';

export const getLocale = cache(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return negotiateLocale({
    chosen: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get('accept-language'),
    country: headerList.get(COUNTRY_HEADER),
  });
});

export async function getDictionary() {
  return dictionaryFor(await getLocale());
}
