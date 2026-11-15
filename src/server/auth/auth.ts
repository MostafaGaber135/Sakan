import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP } from 'better-auth/plugins';
import { prisma } from '@/server/db';
import { sendEmailAfterResponse } from '@/server/email';
import { requesterEmailLanguage } from '@/server/email-language';
import { sendOtpEmail } from '@/server/auth/otp-email';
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
    nextCookies(),
  ],
});
