import 'server-only';
import { headers } from 'next/headers';
import { redirect, RedirectType } from 'next/navigation';
import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import {
  DEMO_BLOCKED_PARAM,
  DEMO_BLOCKED_VALUE,
  DEMO_READ_ONLY_MESSAGE,
  isDemoUserId,
} from '@/lib/demo';
import { HOME_PATH } from '@/lib/paths';
import { demoEnabled } from './config';

/**
 * Demo accounts are shared by every visitor, so they may look but never change anything.
 *
 * The rule is "only a page render may go ahead". Next.js runs every server action, whether the
 * browser sent it with JavaScript or as a plain form post, in its "action" phase, and switches to
 * "render" only to draw the page afterwards. Route handlers run in the "action" phase whatever their
 * method. Anything that cannot be shown to be a page render, including code outside a request, is
 * treated as a write, so a new action or route is blocked without anyone remembering to block it.
 */
export function isPageRender() {
  const store = workUnitAsyncStorage.getStore();
  return store?.type === 'request' && store.phase === 'render';
}

/** Only an explicit choice lets a demo visitor through: sign-out, language and pure reads. */
export type DemoAccess = 'allow';

type SessionLike = { user: { id: string } };

/**
 * Passes real people and page renders through untouched. A demo session ends here when the demo is
 * switched off, and is sent back with a "not in the demo" notice anywhere else.
 */
export async function guardDemoSession<S extends SessionLike>(
  session: S | null,
  access?: DemoAccess,
): Promise<S | null> {
  if (!session || !isDemoUserId(session.user.id)) {
    return session;
  }
  if (!demoEnabled()) {
    return null;
  }
  if (access === 'allow' || isPageRender()) {
    return session;
  }
  return blockDemoAction();
}

const SAFE_METHODS = new Set(['GET', 'HEAD']);

/** Route handlers know their method, so a GET may read; anything else is refused. */
export function guardDemoRoute<S extends SessionLike>(
  session: S | null,
  method: string,
  access?: DemoAccess,
): S | null | Response {
  if (!session || !isDemoUserId(session.user.id)) {
    return session;
  }
  if (!demoEnabled()) {
    return null;
  }
  if (access === 'allow' || SAFE_METHODS.has(method.toUpperCase())) {
    return session;
  }
  return demoReadOnlyResponse();
}

export function demoReadOnlyResponse() {
  return Response.json(
    { error: DEMO_READ_ONLY_MESSAGE },
    { status: 403, headers: { 'Cache-Control': 'no-store' } },
  );
}

/** Back to the page the visitor was on, with a flag the page turns into a friendly notice. */
export async function blockDemoAction(): Promise<never> {
  redirect(await blockedLocation(), RedirectType.replace);
}

async function blockedLocation() {
  const requestHeaders = await headers();
  const host = requestHeaders.get('host');
  const referer = requestHeaders.get('referer');
  let target = new URL(HOME_PATH, 'https://sakan.invalid');
  if (host && referer) {
    try {
      const from = new URL(referer);
      if (from.host === host) {
        target = from;
      }
    } catch {
      // A malformed referer just means going home.
    }
  }
  target.searchParams.set(DEMO_BLOCKED_PARAM, DEMO_BLOCKED_VALUE);
  return `${target.pathname}${target.search}`;
}
