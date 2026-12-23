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
import {
  DEMO_LOCALES,
  DEMO_READ_ONLY_MESSAGE,
  DEMO_ROLES,
  demoLoginId,
  isDemoEmail,
  isDemoUserId,
  type DemoLocale,
  type DemoRole,
} from '@/lib/demo';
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

const demoSignInBody = z.object({
  role: z.enum(DEMO_ROLES as [DemoRole, ...DemoRole[]]),
  locale: z.enum(DEMO_LOCALES as [DemoLocale, ...DemoLocale[]]),
});

/**
 * Signs a visitor in to a shared demo account without a password: the role they chose, in the
 * workspace of their language. Only reachable through auth.api from server actions (the demo
 * buttons, which rate limit it, and the language switch): the HTTP path is disabled.
 * A visitor already in a demo session is moving to the other language, so that session ends here
 * and only theirs: the cookie names it, and nobody else's is touched.
 * The session keeps no IP address or browser details, so visitors never see each other's.
 */
export function demoAuthPlugin() {
  return {
    id: 'sakan-demo',
    endpoints: {
      demoSignIn: createAuthEndpoint(
        DEMO_SIGN_IN_PATH,
        { method: 'POST', body: demoSignInBody },
        async (ctx) => {
          if (!demoEnabled()) {
            throw new APIError('NOT_FOUND');
          }
          const user = await ctx.context.internalAdapter.findUserById(
            demoLoginId(ctx.body.locale, ctx.body.role),
          );
          if (!user) {
            throw new APIError('NOT_FOUND');
          }
          const current = await getSessionFromCtx(ctx).catch(() => null);
          if (current && isDemoUserId(current.user.id)) {
            await ctx.context.internalAdapter.deleteSession(current.session.token);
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
