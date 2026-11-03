// Reads the current session once per request and redirects signed-out users.
// Use `requireUser` in pages and actions that need a signed-in user.
import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';
import { SIGN_IN_PATH } from '@/lib/paths';

export const getSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

export async function requireUser() {
  const session = await getSession();

  if (!session) {
    redirect(SIGN_IN_PATH);
  }

  return session.user;
}
