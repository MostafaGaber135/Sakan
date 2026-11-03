'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { HOME_PATH } from '@/lib/paths';
import { parseThemePreference, THEME_COOKIE } from '@/lib/theme';
import { SECONDS_PER_DAY } from '@/lib/time';

const THEME_COOKIE_MAX_AGE = 365 * SECONDS_PER_DAY;

export async function setThemeAction(theme: string) {
  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, parseThemePreference(theme), {
    path: HOME_PATH,
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: 'lax',
  });
  revalidatePath(HOME_PATH, 'layout');
}
