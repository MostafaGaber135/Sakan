'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { HOME_PATH } from '@/lib/paths';
import { LOCALE_COOKIE, parseLocale } from '@/lib/i18n';
import { SECONDS_PER_DAY } from '@/lib/time';
import { getSession } from '@/server/auth/session';
import { isDemoUserId } from '@/lib/demo';
import { rememberLocale } from '@/server/services/profile';

const LOCALE_COOKIE_MAX_AGE = 365 * SECONDS_PER_DAY;

export async function setLocaleAction(value: string) {
  const locale = parseLocale(value);
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    path: HOME_PATH,
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: 'lax',
  });

  // Saved for emails after the answer goes out, so the page in the new language is not held up.
  // Demo visitors may switch language, but the shared account keeps its own.
  const session = await getSession({ demo: 'allow' });
  if (session && !isDemoUserId(session.user.id)) {
    after(() => rememberLocale(session.user.id, locale));
  }
  revalidatePath(HOME_PATH, 'layout');
}
