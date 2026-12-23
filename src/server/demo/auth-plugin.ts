import 'server-only';
import type { BetterAuthPlugin } from 'better-auth';
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { z } from 'zod';
import { DEMO_LOGIN_IDS, DEMO_READ_ONLY_MESSAGE, isDemoEmail, isDemoUserId } from '@/lib/demo';
import { demoEnabled } from './config';

export const DEMO_SIGN_IN_PATH = '/demo/sign-in';

/** Long enough to look around; the refresh clears the leftovers. */
export const DEMO_SESSION_MINUTES = 120;

/** What a demo session may do through Better Auth: look itself up, and sign out. */
const DEMO_ALLOWED_PATHS = new Set(['/get-session', '/sign-out', '/ok', '/error']);

const EMAIL_FIELDS = ['email', 'newEmail'] as const;

function namesDemoEmail(body: unknown) {
  if (!body || typeof body !== 'object') {
    return false;
  }
  const record = body as Record<string, unknown>;
  return EMAIL_FIELDS.some((field) => {
    const value = record[field];
    return typeof value === 'string' && isDemoEmail(value);
  });
}

function refuse(): never {
  throw new APIError('FORBIDDEN', { message: DEMO_READ_ONLY_MESSAGE, code: 'DEMO_READ_ONLY' });
}

/**
 * Signs a visitor in to a shared demo account without a password. Only reachable through
 * auth.api from the demo server action, which rate limits it: the HTTP path is disabled.
 * The session keeps no IP address or browser details, so visitors never see each other's.
 */
export function demoAuthPlugin() {
  return {
    id: 'sakan-demo',
    endpoints: {
      demoSignIn: createAuthEndpoint(
        DEMO_SIGN_IN_PATH,
        { method: 'POST', body: z.object({ role: z.enum(['admin', 'resident']) }) },
        async (ctx) => {
          if (!demoEnabled()) {
            throw new APIError('NOT_FOUND');
          }
          const user = await ctx.context.internalAdapter.findUserById(
            DEMO_LOGIN_IDS[ctx.body.role],
          );
          if (!user) {
            throw new APIError('NOT_FOUND');
          }
          const session = await ctx.context.internalAdapter.createSession(
            user.id,
            true,
            {
              ipAddress: '',
              userAgent: '',
              expiresAt: new Date(Date.now() + DEMO_SESSION_MINUTES * 60_000),
            },
            true,
          );
          await setSessionCookie(ctx, { session, user }, true);
          return ctx.json({ userId: user.id });
        },
      ),
    },
    hooks: {
      before: [
        {
          matcher: () => true,
          handler: createAuthMiddleware(async (ctx) => {
            if (ctx.path === DEMO_SIGN_IN_PATH) {
              return;
            }
            // No sign-up, code, reset, email change or Google account on the demo subdomain.
            if (namesDemoEmail(ctx.body)) {
              refuse();
            }
            if (DEMO_ALLOWED_PATHS.has(ctx.path)) {
              return;
            }
            const session = await getSessionFromCtx(ctx).catch(() => null);
            if (session && isDemoUserId(session.user.id)) {
              refuse();
            }
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
