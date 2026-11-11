'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { HOME_PATH } from '@/lib/paths';
import { LOCALE_COOKIE, parseLocale } from '@/lib/i18n';
import { SECONDS_PER_DAY } from '@/lib/time';
import { getSession } from '@/server/auth/session';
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

  const session = await getSession();
  if (session) {
    await rememberLocale(session.user.id, locale);
  }
  revalidatePath(HOME_PATH, 'layout');
}
