import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { prisma } from '@/server/db';
import { sendEmail } from '@/server/email';
import { changeEmailConfirmationEmail, passwordResetEmail, verifyEmailEmail } from '@/lib/emails';

const ONE_HOUR = 60 * 60;
const ONE_DAY = 60 * 60 * 24;

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: ONE_HOUR,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      void sendEmail({
        to: user.email,
        ...passwordResetEmail({ name: user.name, link: url }),
      }).catch(console.error);
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail({ to: user.email, ...verifyEmailEmail({ name: user.name, link: url }) }).catch(
        console.error,
      );
    },
  },

  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        void sendEmail({
          to: user.email,
          ...changeEmailConfirmationEmail({ name: user.name, newEmail, link: url }),
        }).catch(console.error);
      },
    },
  },

  session: {
    expiresIn: ONE_DAY * 7,
    updateAge: ONE_DAY,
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
    window: 60,
    max: 30,
  },

  plugins: [nextCookies()],
});
