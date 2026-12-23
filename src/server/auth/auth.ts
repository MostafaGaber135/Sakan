import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP } from 'better-auth/plugins';
import { prisma } from '@/server/db';
import { sendEmailAfterResponse } from '@/server/email';
import { requesterEmailLanguage } from '@/server/email-language';
import { sendOtpEmail } from '@/server/auth/otp-email';
import {
  GOOGLE_PROVIDER_ID,
  googleCredentials,
  mapGoogleProfile,
  withoutOAuthTokens,
  type GoogleProfile,
} from '@/server/auth/google';
import { passwordChangedEmail } from '@/lib/emails';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  OTP_ALLOWED_ATTEMPTS,
  OTP_LENGTH,
  OTP_TTL_MINUTES,
} from '@/lib/auth-policy';
import { appUrl, PRODUCTION_URL } from '@/lib/app-url';
import { SECONDS_PER_DAY, SECONDS_PER_MINUTE } from '@/lib/time';
import { isDemoEmail, isDemoUserId } from '@/lib/demo';
import { demoAuthPlugin, DEMO_SIGN_IN_PATH } from '@/server/demo/auth-plugin';

const SESSION_TTL_SECONDS = 7 * SECONDS_PER_DAY;
const SESSION_REFRESH_SECONDS = SECONDS_PER_DAY;
const AUTH_API_RATE_LIMIT = { window: SECONDS_PER_MINUTE, max: 30 };
const GOOGLE_SCOPES = ['openid', 'email', 'profile'];
const GOOGLE_EMAIL_NOT_VERIFIED = 'google_email_not_verified';
const DEMO_EMAIL_REFUSED = 'demo_email';

const google = googleCredentials();

export const auth = betterAuth({
  baseURL: appUrl(),
  trustedOrigins: [appUrl(), PRODUCTION_URL],
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => {
      sendEmailAfterResponse({
        to: user.email,
        ...passwordChangedEmail({ name: user.name }, await requesterEmailLanguage(user.id)),
      });
    },
  },

  // The emailOTP plugin replaces the link email with a code (overrideDefaultEmailVerification).
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },

  // Only added when both keys are set; without them the button is hidden too.
  socialProviders: google
    ? {
        google: {
          ...google,
          disableDefaultScope: true,
          scope: GOOGLE_SCOPES,
          prompt: 'select_account',
          mapProfileToUser: (profile) => mapGoogleProfile(profile as GoogleProfile),
        },
      }
    : {},

  account: {
    // Google is linked to an existing account only when both sides have proven the email; an
    // unproven local account is cleaned up first (see secureUnverifiedAccount).
    accountLinking: { enabled: true, requireLocalEmailVerified: true },
    updateAccountOnSignIn: false,
    encryptOAuthTokens: true,
  },

  user: {
    validateUserInfo: ({ user, source }) => {
      // The demo subdomain belongs to the seeded demo accounts only.
      if (isDemoEmail(user.email)) {
        return { error: DEMO_EMAIL_REFUSED };
      }
      if (
        source.method === 'oauth' &&
        source.oauth?.providerId === GOOGLE_PROVIDER_ID &&
        user.emailVerified !== true
      ) {
        return { error: GOOGLE_EMAIL_NOT_VERIFIED };
      }
    },
  },

  databaseHooks: {
    // Demo accounts are created by the seed script only, and never get a password or Google.
    user: {
      create: { before: async (user) => (isDemoEmail(user.email) ? false : { data: user }) },
      update: {
        before: async (user) => (user.email && isDemoEmail(user.email) ? false : { data: user }),
      },
    },
    account: {
      create: {
        before: async (account) =>
          isDemoUserId(account.userId) ? false : { data: withoutOAuthTokens(account) },
      },
      update: { before: async (account) => ({ data: withoutOAuthTokens(account) }) },
    },
    // Shared accounts: one visitor must never see another's IP address or device.
    session: {
      create: {
        before: async (session) =>
          isDemoUserId(session.userId)
            ? { data: { ...session, ipAddress: '', userAgent: '' } }
            : { data: session },
      },
    },
  },

  // A failed or cancelled Google sign-in lands back on the sign-in page with ?error=.
  onAPIError: { errorURL: `${appUrl()}/sign-in` },

  session: {
    expiresIn: SESSION_TTL_SECONDS,
    updateAge: SESSION_REFRESH_SECONDS,
  },

  // Every flow goes through server actions with their own validation and rate limits.
  disabledPaths: [
    '/sign-in/email',
    '/sign-up/email',
    '/request-password-reset',
    '/reset-password',
    '/send-verification-email',
    '/verify-email',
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
    '/email-otp/send-verification-otp',
    '/email-otp/check-verification-otp',
    '/email-otp/verify-email',
    '/sign-in/email-otp',
    '/email-otp/request-password-reset',
    '/forget-password/email-otp',
    '/email-otp/reset-password',
    '/email-otp/request-email-change',
    '/email-otp/change-email',
    // Google sign-in starts in a server action; only its callback is public.
    '/sign-in/social',
    '/link-social',
    '/unlink-account',
    '/list-accounts',
    '/account-info',
    '/get-access-token',
    '/refresh-token',
    // Demo sign-in runs only through auth.api, from its rate-limited server action.
    DEMO_SIGN_IN_PATH,
  ],

  rateLimit: {
    enabled: true,
    ...AUTH_API_RATE_LIMIT,
  },

  plugins: [
    emailOTP({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_TTL_MINUTES * SECONDS_PER_MINUTE,
      allowedAttempts: OTP_ALLOWED_ATTEMPTS,
      storeOTP: 'hashed',
      overrideDefaultEmailVerification: true,
      changeEmail: { enabled: true },
      sendVerificationOTP: sendOtpEmail,
    }),
    demoAuthPlugin(),
    nextCookies(),
  ],
});
