'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { HOME_PATH, workspacePath } from '@/lib/paths';
import { LOCALE_COOKIE, parseLocale, type Locale } from '@/lib/i18n';
import { SECONDS_PER_DAY } from '@/lib/time';
import { auth } from '@/server/auth/auth';
import { getSession } from '@/server/auth/session';
import { refreshDemo } from '@/server/demo/refresh';
import { DEMO_WORKSPACE_IDS, demoAccountOf, isDemoUserId } from '@/lib/demo';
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

  if (session && (await moveDemoVisitor(session.user.id, locale))) {
    redirect(workspacePath(DEMO_WORKSPACE_IDS[locale]));
  }
}

/**
 * Each language has its own demo workspace, so a demo visitor who switches language moves to the
 * same role in the other one. If that fails, they stay where they are, in the new language.
 */
async function moveDemoVisitor(userId: string, locale: Locale) {
  const account = demoAccountOf(userId);
  if (!account?.role || account.locale === locale) {
    return false;
  }
  try {
    await refreshDemo({ locales: [locale] });
  } catch (error) {
    console.error('[demo] refresh failed, keeping the current data', {
      message: error instanceof Error ? error.message : String(error),
    });
  }
  try {
    await auth.api.demoSignIn({ body: { role: account.role, locale }, headers: await headers() });
    return true;
  } catch (error) {
    console.error('[demo] language switch failed', {
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
