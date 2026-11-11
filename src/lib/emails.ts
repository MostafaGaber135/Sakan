import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { INVITATION_TTL_DAYS } from '@/lib/invitations';
import { toSingleLine } from '@/lib/text';
import { composeEmail, type EmailContent } from '@/lib/email-layout';
import { en, type Dictionary } from '@/lib/i18n/dictionaries/en';
import { dictionaryFor, directionOf, type Locale } from '@/lib/i18n';
import type { MemberRole } from '@/generated/prisma/client';

/** Every email can be written in the recipient's language; English when none is given. */
type Language = { dictionary: Dictionary; locale: Locale };

const ENGLISH: Language = { dictionary: en, locale: 'en' };

export function emailLanguage(locale: Locale): Language {
  return { dictionary: dictionaryFor(locale), locale };
}

function chromeOf({ dictionary, locale }: Language) {
  return { direction: directionOf(locale), lang: locale, ...dictionary.emails.chrome };
}

function greet({ dictionary }: Language, name: string) {
  return dictionary.emails.greet(toSingleLine(name));
}

export function invitationEmail(
  input: { workspaceName: string; inviterName: string; role: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const { dictionary } = language;
  const text = dictionary.emails.invitation;
  const workspace = toSingleLine(input.workspaceName);
  const role =
    dictionary.labels.roleWithArticle[input.role as MemberRole] ?? dictionary.emails.aMember;
  return composeEmail(
    {
      subject: text.subject(workspace),
      heading: text.heading(workspace),
      paragraphs: [text.body(toSingleLine(input.inviterName), workspace, role)],
      action: { label: text.action, url: input.link },
      footnote: text.footnote(INVITATION_TTL_DAYS),
    },
    chromeOf(language),
  );
}

export function passwordResetEmail(
  input: { name: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.passwordReset;
  return composeEmail(
    {
      subject: text.subject,
      heading: text.heading,
      greeting: greet(language, input.name),
      paragraphs: [text.body],
      action: { label: text.action, url: input.link },
      footnote: text.footnote(PASSWORD_RESET_TTL_HOURS),
    },
    chromeOf(language),
  );
}

export function emailVerificationEmail(
  input: { name: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.verification;
  return composeEmail(
    {
      subject: text.subject,
      heading: text.heading,
      greeting: greet(language, input.name),
      paragraphs: [text.body],
      action: { label: text.action, url: input.link },
    },
    chromeOf(language),
  );
}

export function paymentReminderEmail(
  input: { name: string; workspaceName: string; unitLabel: string; amount: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.paymentReminder;
  const workspace = toSingleLine(input.workspaceName);
  const unitLabel = toSingleLine(input.unitLabel);
  return composeEmail(
    {
      subject: text.subject(workspace, input.amount, unitLabel),
      greeting: greet(language, input.name),
      paragraphs: [text.body(unitLabel, workspace, input.amount)],
      action: { label: text.action, url: input.link },
    },
    chromeOf(language),
  );
}

export function changeEmailConfirmationEmail(
  input: { name: string; newEmail: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.changeEmail;
  return composeEmail(
    {
      subject: text.subject,
      heading: text.heading,
      greeting: greet(language, input.name),
      paragraphs: [text.body(toSingleLine(input.newEmail))],
      action: { label: text.action, url: input.link },
      footnote: text.footnote,
    },
    chromeOf(language),
  );
}

export function announcementEmail(
  input: {
    name: string;
    workspaceName: string;
    authorName: string;
    title: string;
    body: string;
    link: string;
  },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.announcement;
  const workspace = toSingleLine(input.workspaceName);
  return composeEmail(
    {
      subject: text.subject(workspace, toSingleLine(input.title)),
      greeting: greet(language, input.name),
      paragraphs: [text.intro(toSingleLine(input.authorName), workspace), input.body],
      action: { label: text.action, url: input.link },
    },
    chromeOf(language),
  );
}

export function passwordChangedEmail(
  input: { name: string; link: string },
  language: Language = ENGLISH,
): EmailContent {
  const text = language.dictionary.emails.passwordChanged;
  return composeEmail(
    {
      subject: text.subject,
      heading: text.heading,
      greeting: greet(language, input.name),
      paragraphs: [text.body],
      action: { label: text.action, url: input.link },
      footnote: text.footnote,
    },
    chromeOf(language),
  );
}
