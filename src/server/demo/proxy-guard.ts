import 'server-only';
import { getSessionCookie } from 'better-auth/cookies';
import { auth } from '@/server/auth/auth';
import { DEMO_WORKSPACE_ID, isDemoUserId } from '@/lib/demo';
import { demoReadOnlyResponse } from './guard';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Writes a demo visitor may still send: signing out, and asking Sakai (canned answers). */
const DEMO_ALLOWED_WRITES = new Set([
  '/api/auth/sign-out',
  `/api/workspaces/${DEMO_WORKSPACE_ID}/assistant`,
]);

/**
 * The first of two checks on API writes: the proxy turns a demo visitor away before the route runs.
 * Each route checks again (getRouteSession), so skipping the proxy changes nothing.
 * Returns the refusal, or null to let the request through.
 */
export async function refuseDemoApiWrite(request: Request): Promise<Response | null> {
  if (SAFE_METHODS.has(request.method.toUpperCase())) {
    return null;
  }
  if (DEMO_ALLOWED_WRITES.has(new URL(request.url).pathname)) {
    return null;
  }
  // Most writes come from people who are not signed in at all (Blob callbacks, cron).
  if (!getSessionCookie(request.headers)) {
    return null;
  }
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  return session && isDemoUserId(session.user.id) ? demoReadOnlyResponse() : null;
}
