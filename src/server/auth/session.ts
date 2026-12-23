import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';
import { SIGN_IN_PATH } from '@/lib/paths';
import { guardDemoRoute, guardDemoSession, type DemoAccess } from '@/server/demo/guard';

const readSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

export type Session = NonNullable<Awaited<ReturnType<typeof readSession>>>;

/**
 * Who is signed in. In a server action a demo visitor is turned back (see guardDemoSession) unless
 * the caller passes `demo: 'allow'`, which only sign-out, language and pure reads may do.
 */
export async function getSession(options: { demo?: DemoAccess } = {}) {
  return guardDemoSession(await readSession(), options.demo);
}

export async function requireUser(options: { demo?: DemoAccess } = {}) {
  const session = await getSession(options);

  if (!session) {
    redirect(SIGN_IN_PATH);
  }

  return session.user;
}

/**
 * For server actions that run before anyone signs in (sign-in, sign-up, codes, password reset):
 * they never read the session themselves, so this turns a demo visitor back like everywhere else.
 */
export async function rejectDemoSession() {
  await getSession();
}

/**
 * For route handlers: a demo visitor may GET, and gets a 403 for anything else. Returns the
 * response to send when the request is refused.
 */
export async function getRouteSession(request: Request, options: { demo?: DemoAccess } = {}) {
  return guardDemoRoute(await readSession(), request.method, options.demo);
}
