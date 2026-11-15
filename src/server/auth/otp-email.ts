import 'server-only';
import type { EmailContent } from '@/lib/email-layout';
import {
  changeEmailConfirmationEmail,
  emailVerificationEmail,
  passwordResetEmail,
  type emailLanguage,
} from '@/lib/emails';
import { prisma } from '@/server/db';
import { sendEmailAfterResponse } from '@/server/email';
import { currentEmailLanguage, requesterEmailLanguage } from '@/server/email-language';

type OtpType = 'sign-in' | 'email-verification' | 'forget-password' | 'change-email';
type Language = ReturnType<typeof emailLanguage>;
type OtpEmailBuilder = (name: string, code: string, language: Language) => EmailContent;

/** Sign-in by code is not offered, so that type has no email. */
const OTP_EMAILS: Partial<Record<OtpType, OtpEmailBuilder>> = {
  'email-verification': (name, code, language) => emailVerificationEmail({ name, code }, language),
  'forget-password': (name, code, language) => passwordResetEmail({ name, code }, language),
  'change-email': (_name, code, language) => changeEmailConfirmationEmail({ code }, language),
};

export async function sendOtpEmail({
  email,
  otp,
  type,
}: {
  email: string;
  otp: string;
  type: OtpType;
}) {
  const build = OTP_EMAILS[type];
  if (!build) {
    return;
  }
  // A change-email code goes to the new address, which has no account yet.
  const account = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true },
  });
  const language = account
    ? await requesterEmailLanguage(account.id)
    : await currentEmailLanguage();
  sendEmailAfterResponse({ to: email, ...build(account?.name ?? '', otp, language) });
}
