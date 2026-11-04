import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { INVITATION_TTL_DAYS } from '@/lib/invitations';
import { pluralize, toSingleLine } from '@/lib/text';
import { ROLE_WITH_ARTICLE } from '@/lib/labels';
import { composeEmail, type EmailContent } from '@/lib/email-layout';
import type { MemberRole } from '@/generated/prisma/client';

function greet(name: string) {
  return `Hi ${toSingleLine(name)},`;
}

export function invitationEmail(input: {
  workspaceName: string;
  inviterName: string;
  role: string;
  link: string;
}): EmailContent {
  const workspace = toSingleLine(input.workspaceName);
  const role = ROLE_WITH_ARTICLE[input.role as MemberRole] ?? 'a member';
  return composeEmail({
    subject: `You are invited to ${workspace} on Sakan`,
    heading: `Join ${workspace} on Sakan`,
    paragraphs: [
      `${toSingleLine(input.inviterName)} invited you to join ${workspace} on Sakan as ${role}.`,
    ],
    action: { label: 'Accept the invitation', url: input.link },
    footnote: `This link expires in ${pluralize(INVITATION_TTL_DAYS, 'day')}. If you did not expect this email, you can ignore it.`,
  });
}

export function passwordResetEmail(input: { name: string; link: string }): EmailContent {
  return composeEmail({
    subject: 'Reset your Sakan password',
    heading: 'Reset your password',
    greeting: greet(input.name),
    paragraphs: [
      'Someone asked to reset the password of your Sakan account. If it was you, use the button below.',
    ],
    action: { label: 'Reset password', url: input.link },
    footnote: `The link expires in ${pluralize(PASSWORD_RESET_TTL_HOURS, 'hour')}. If you did not ask for this, ignore this email and your password stays the same.`,
  });
}

export function emailVerificationEmail(input: { name: string; link: string }): EmailContent {
  return composeEmail({
    subject: 'Confirm your email for Sakan',
    heading: 'Confirm your email',
    greeting: greet(input.name),
    paragraphs: ['Welcome to Sakan. Confirm your email address to finish setting up your account.'],
    action: { label: 'Confirm email', url: input.link },
  });
}

export function paymentReminderEmail(input: {
  name: string;
  workspaceName: string;
  unitLabel: string;
  amount: string;
  link: string;
}): EmailContent {
  const workspace = toSingleLine(input.workspaceName);
  const unitLabel = toSingleLine(input.unitLabel);
  return composeEmail({
    subject: `${workspace}: ${input.amount} due for ${unitLabel}`,
    greeting: greet(input.name),
    paragraphs: [`${unitLabel} in ${workspace} owes ${input.amount}.`],
    action: { label: 'See the statement', url: input.link },
  });
}

export function changeEmailConfirmationEmail(input: {
  name: string;
  newEmail: string;
  link: string;
}): EmailContent {
  return composeEmail({
    subject: 'Confirm the new email for your Sakan account',
    heading: 'Confirm your new email',
    greeting: greet(input.name),
    paragraphs: [
      `Someone asked to change the email of your Sakan account to ${toSingleLine(input.newEmail)}.`,
    ],
    action: { label: 'Confirm the change', url: input.link },
    footnote: 'If you did not ask for this, ignore this email and change your password.',
  });
}

export function announcementEmail(input: {
  name: string;
  workspaceName: string;
  authorName: string;
  title: string;
  body: string;
  link: string;
}): EmailContent {
  const workspace = toSingleLine(input.workspaceName);
  return composeEmail({
    subject: `${workspace}: ${toSingleLine(input.title)}`,
    greeting: greet(input.name),
    paragraphs: [
      `${toSingleLine(input.authorName)} posted an announcement in ${workspace}:`,
      input.body,
    ],
    action: { label: 'See all announcements', url: input.link },
  });
}

export function passwordChangedEmail(input: { name: string; link: string }): EmailContent {
  return composeEmail({
    subject: 'Your Sakan password was changed',
    heading: 'Your password was changed',
    greeting: greet(input.name),
    paragraphs: [
      'The password of your Sakan account was just changed, and you were signed out on your other devices.',
    ],
    action: { label: 'Sign in to Sakan', url: input.link },
    footnote:
      "If you didn't do this, reset your password right away from the sign-in page and contact your building's admin.",
  });
}
