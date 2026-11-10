'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { HOME_PATH } from '@/lib/paths';
import { LOCALE_COOKIE, parseLocale } from '@/lib/i18n';
import { SECONDS_PER_DAY } from '@/lib/time';

const LOCALE_COOKIE_MAX_AGE = 365 * SECONDS_PER_DAY;

export async function setLocaleAction(locale: string) {
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, parseLocale(locale), {
    path: HOME_PATH,
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: 'lax',
  });
  revalidatePath(HOME_PATH, 'layout');
}
