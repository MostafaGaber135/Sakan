'use server';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/server/auth/auth';
import { rejectDemoSession } from '@/server/auth/session';
import { demoEnabled } from '@/server/demo/config';
import { refreshDemo } from '@/server/demo/refresh';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';
import { rateLimitCheck } from '@/lib/rate-limits';
import { DEMO_WORKSPACE_ID, type DemoRole } from '@/lib/demo';
import { SIGN_IN_PATH, workspacePath } from '@/lib/paths';
import { DEMO_SIGN_IN_ERROR_PARAM, type DemoSignInProblem } from '@/lib/demo-sign-in';

const ROLES: readonly DemoRole[] = ['admin', 'resident'];

function signInPage(problem: DemoSignInProblem) {
  return `${SIGN_IN_PATH}?${DEMO_SIGN_IN_ERROR_PARAM}=${problem}`;
}

/** The limit counts per address without keeping the address itself. */
function addressKey(ip: string) {
  return createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

/**
 * One click, no password: a new session on a shared demo account. A stale demo is refreshed first;
 * if that fails or another visitor is already refreshing it, the visitor goes in with what is there.
 */
export async function signInAsDemoAction(formData: FormData) {
  await rejectDemoSession();
  if (!demoEnabled()) {
    redirect(signInPage('unavailable'));
  }
  const role = ROLES.find((candidate) => candidate === formData.get('role'));
  if (!role) {
    redirect(signInPage('unavailable'));
  }

  const limited = await checkRateLimits([
    rateLimitCheck('demoSignIn', addressKey(await getClientIp())),
  ]);
  if (limited) {
    redirect(signInPage('busy'));
  }

  try {
    await refreshDemo();
  } catch (error) {
    // Never the visitor's address: only what went wrong.
    console.error('[demo] refresh failed, keeping the current data', {
      message: error instanceof Error ? error.message : String(error),
    });
  }

  let signedIn = false;
  try {
    await auth.api.demoSignIn({ body: { role }, headers: await headers() });
    signedIn = true;
  } catch (error) {
    console.error('[demo] sign-in failed', {
      message: error instanceof Error ? error.message : String(error),
    });
  }
  redirect(signedIn ? workspacePath(DEMO_WORKSPACE_ID) : signInPage('unavailable'));
}
