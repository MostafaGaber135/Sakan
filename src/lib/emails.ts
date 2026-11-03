import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { INVITATION_TTL_DAYS } from '@/lib/invitations';
import { pluralize, toSingleLine } from '@/lib/text';

type EmailContent = {
  subject: string;
  text: string;
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'an admin',
  TREASURER: 'the treasurer',
  STAFF: 'a staff member',
  RESIDENT: 'a resident',
};

export function invitationEmail(input: {
  workspaceName: string;
  inviterName: string;
  role: string;
  link: string;
}): EmailContent {
  const workspace = toSingleLine(input.workspaceName);
  const role = ROLE_LABELS[input.role] ?? 'a member';
  return {
    subject: `You are invited to ${workspace} on Sakan`,
    text: [
      `${toSingleLine(input.inviterName)} invited you to join ${workspace} on Sakan as ${role}.`,
      '',
      `Accept the invitation: ${input.link}`,
      '',
      `This link expires in ${pluralize(INVITATION_TTL_DAYS, 'day')}. If you did not expect this email, you can ignore it.`,
    ].join('\n'),
  };
}

export function passwordResetEmail(input: { name: string; link: string }): EmailContent {
  return {
    subject: 'Reset your Sakan password',
    text: [
      `Hi ${toSingleLine(input.name)},`,
      '',
      `Someone asked to reset the password of your Sakan account. If it was you, open this link: ${input.link}`,
      '',
      `The link expires in ${pluralize(PASSWORD_RESET_TTL_HOURS, 'hour')}. If you did not ask for this, ignore this email and your password stays the same.`,
    ].join('\n'),
  };
}

export function emailVerificationEmail(input: { name: string; link: string }): EmailContent {
  return {
    subject: 'Confirm your email for Sakan',
    text: [
      `Hi ${toSingleLine(input.name)},`,
      '',
      `Confirm your email address by opening this link: ${input.link}`,
    ].join('\n'),
  };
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
  return {
    subject: `${workspace}: ${input.amount} due for ${unitLabel}`,
    text: [
      `Hi ${toSingleLine(input.name)},`,
      '',
      `${unitLabel} in ${workspace} owes ${input.amount}.`,
      '',
      `See the statement: ${input.link}`,
    ].join('\n'),
  };
}

export function changeEmailConfirmationEmail(input: {
  name: string;
  newEmail: string;
  link: string;
}): EmailContent {
  return {
    subject: 'Confirm the new email for your Sakan account',
    text: [
      `Hi ${toSingleLine(input.name)},`,
      '',
      `Someone asked to change the email of your Sakan account to ${toSingleLine(input.newEmail)}.`,
      '',
      `If it was you, confirm the change: ${input.link}`,
      '',
      'If you did not ask for this, ignore this email and change your password.',
    ].join('\n'),
  };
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
  return {
    subject: `${workspace}: ${toSingleLine(input.title)}`,
    text: [
      `Hi ${toSingleLine(input.name)},`,
      '',
      `${toSingleLine(input.authorName)} posted an announcement in ${workspace}:`,
      '',
      input.body,
      '',
      `See all announcements: ${input.link}`,
    ].join('\n'),
  };
}
