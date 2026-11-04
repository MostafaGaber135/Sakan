import {
  announcementEmail,
  changeEmailConfirmationEmail,
  emailVerificationEmail,
  invitationEmail,
  passwordChangedEmail,
  passwordResetEmail,
  paymentReminderEmail,
} from '@/lib/emails';
import type { EmailContent } from '@/lib/email-layout';

const SAMPLE_LINK = 'https://sakan-woad.vercel.app/';
const SAMPLE_NAME = 'Mostafa Gaber';

export const EMAIL_PREVIEWS: Record<string, { label: string; render: () => EmailContent }> = {
  verification: {
    label: 'Confirm email (activation)',
    render: () => emailVerificationEmail({ name: SAMPLE_NAME, link: SAMPLE_LINK }),
  },
  'password-reset': {
    label: 'Forgot password',
    render: () => passwordResetEmail({ name: SAMPLE_NAME, link: SAMPLE_LINK }),
  },
  'password-changed': {
    label: 'Password changed',
    render: () => passwordChangedEmail({ name: SAMPLE_NAME, link: SAMPLE_LINK }),
  },
  'change-email': {
    label: 'Change email',
    render: () =>
      changeEmailConfirmationEmail({
        name: SAMPLE_NAME,
        newEmail: 'new@example.com',
        link: SAMPLE_LINK,
      }),
  },
  invitation: {
    label: 'Invitation',
    render: () =>
      invitationEmail({
        workspaceName: 'Nile Tower',
        inviterName: SAMPLE_NAME,
        role: 'RESIDENT',
        link: SAMPLE_LINK,
      }),
  },
  'payment-reminder': {
    label: 'Payment reminder',
    render: () =>
      paymentReminderEmail({
        name: SAMPLE_NAME,
        workspaceName: 'Nile Tower',
        unitLabel: 'Unit 101',
        amount: 'EGP 350.00',
        link: SAMPLE_LINK,
      }),
  },
  announcement: {
    label: 'Announcement',
    render: () =>
      announcementEmail({
        name: SAMPLE_NAME,
        workspaceName: 'Nile Tower',
        authorName: 'Building admin',
        title: 'Water cut tomorrow',
        body: 'The water will be cut from 10 AM to 2 PM for maintenance.',
        link: SAMPLE_LINK,
      }),
  },
};
