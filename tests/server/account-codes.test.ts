import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emailLanguage } from '@/lib/emails';
import { prisma } from '@/server/db';
import { resetDatabase } from '../helpers';

type SentEmail = { to: string; subject: string; text: string };
const sent: SentEmail[] = [];

vi.mock('@/server/email', () => ({
  sendEmailAfterResponse: (email: SentEmail) => sent.push(email),
}));
vi.mock('@/server/email-language', () => ({
  requesterEmailLanguage: async () => emailLanguage('en'),
  currentEmailLanguage: async () => emailLanguage('en'),
}));
// Outside a request there are no cookies to write.
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }));

const { auth } = await import('@/server/auth/auth');

const PASSWORD = 'Strong-pass-1';
const NEW_PASSWORD = 'Stronger-pass-2';
const CODE_IN_TEXT = /\b(\d{6})\b/;

function lastCodeTo(email: string) {
  const message = sent.findLast((item) => item.to === email);
  const code = message?.text.match(CODE_IN_TEXT)?.[1];
  if (!code) {
    throw new Error(`No code was emailed to ${email}`);
  }
  return code;
}

async function signUp(email: string) {
  await auth.api.signUpEmail({ body: { name: 'Laila', email, password: PASSWORD } });
}

describe('account emails send a 6-digit code instead of a link', () => {
  beforeEach(async () => {
    sent.length = 0;
    await resetDatabase();
  });

  it('confirms a new account with the emailed code', async () => {
    await signUp('laila@test.com');

    const email = sent.at(-1);
    expect(email?.subject).toBe('Your Sakan confirmation code');
    expect(email?.text).not.toMatch(/https?:\/\//);

    await auth.api.verifyEmailOTP({
      body: { email: 'laila@test.com', otp: lastCodeTo('laila@test.com') },
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'laila@test.com' } });
    expect(user.emailVerified).toBe(true);
  });

  it('refuses a wrong code and does not store the code in plain text', async () => {
    await signUp('laila@test.com');
    const code = lastCodeTo('laila@test.com');

    await expect(
      auth.api.verifyEmailOTP({ body: { email: 'laila@test.com', otp: '000000' } }),
    ).rejects.toMatchObject({ body: { code: 'INVALID_OTP' } });

    const stored = await prisma.verification.findMany();
    expect(stored.some((row) => row.value.includes(code))).toBe(false);
  });

  it('resets the password with the emailed code', async () => {
    await signUp('laila@test.com');
    await auth.api.verifyEmailOTP({
      body: { email: 'laila@test.com', otp: lastCodeTo('laila@test.com') },
    });

    await auth.api.requestPasswordResetEmailOTP({ body: { email: 'laila@test.com' } });
    expect(sent.at(-1)?.subject).toBe('Your Sakan password reset code');

    await auth.api.resetPasswordEmailOTP({
      body: { email: 'laila@test.com', otp: lastCodeTo('laila@test.com'), password: NEW_PASSWORD },
    });

    const signedIn = await auth.api.signInEmail({
      body: { email: 'laila@test.com', password: NEW_PASSWORD },
    });
    expect(signedIn.user.email).toBe('laila@test.com');
    expect(sent.at(-1)?.subject).toBe('Your Sakan password was changed');
  });

  it('sends no reset code to an email without an account', async () => {
    await auth.api.requestPasswordResetEmailOTP({ body: { email: 'nobody@test.com' } });

    expect(sent).toHaveLength(0);
  });
});
