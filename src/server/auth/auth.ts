import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { prisma } from '@/server/db';
import { sendEmailAfterResponse } from '@/server/email';
import { requesterEmailLanguage } from '@/server/email-language';
import {
  changeEmailConfirmationEmail,
  passwordChangedEmail,
  passwordResetEmail,
  emailVerificationEmail,
} from '@/lib/emails';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PASSWORD_RESET_TTL_HOURS,
  VERIFICATION_TTL_HOURS,
} from '@/lib/auth-policy';
import { absoluteUrl, appUrl, PRODUCTION_URL } from '@/lib/app-url';
import { SIGN_IN_PATH } from '@/lib/paths';
import { SECONDS_PER_DAY, SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from '@/lib/time';

const SESSION_TTL_SECONDS = 7 * SECONDS_PER_DAY;
const SESSION_REFRESH_SECONDS = SECONDS_PER_DAY;
const AUTH_API_RATE_LIMIT = { window: SECONDS_PER_MINUTE, max: 30 };

export const auth = betterAuth({
  baseURL: appUrl(),
  trustedOrigins: [appUrl(), PRODUCTION_URL],
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: PASSWORD_RESET_TTL_HOURS * SECONDS_PER_HOUR,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => {
      sendEmailAfterResponse({
        to: user.email,
        ...passwordChangedEmail(
          { name: user.name, link: absoluteUrl(SIGN_IN_PATH) },
          await requesterEmailLanguage(user.id),
        ),
      });
    },
    sendResetPassword: async ({ user, url }) => {
      sendEmailAfterResponse({
        to: user.email,
        ...passwordResetEmail(
          { name: user.name, link: url },
          await requesterEmailLanguage(user.id),
        ),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: VERIFICATION_TTL_HOURS * SECONDS_PER_HOUR,
    sendVerificationEmail: async ({ user, url }) => {
      sendEmailAfterResponse({
        to: user.email,
        ...emailVerificationEmail(
          { name: user.name, link: url },
          await requesterEmailLanguage(user.id),
        ),
      });
    },
  },

  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        sendEmailAfterResponse({
          to: user.email,
          ...changeEmailConfirmationEmail(
            { name: user.name, newEmail, link: url },
            await requesterEmailLanguage(user.id),
          ),
        });
      },
    },
  },

  session: {
    expiresIn: SESSION_TTL_SECONDS,
    updateAge: SESSION_REFRESH_SECONDS,
  },

  disabledPaths: [
    '/sign-in/email',
    '/sign-up/email',
    '/request-password-reset',
    '/reset-password',
    '/change-password',
    '/change-email',
    '/verify-password',
    '/update-user',
    '/delete-user',
    '/set-password',
    '/list-sessions',
    '/revoke-session',
    '/revoke-sessions',
    '/revoke-other-sessions',
  ],

  rateLimit: {
    enabled: true,
    ...AUTH_API_RATE_LIMIT,
  },

  plugins: [nextCookies()],
});
