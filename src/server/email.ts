import 'server-only';
import { after } from 'next/server';
import { Resend } from 'resend';

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM ?? 'Sakan <onboarding@resend.dev>';
const resend = apiKey ? new Resend(apiKey) : null;

export async function sendEmail(message: EmailMessage) {
  if (!resend) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('[email] RESEND_API_KEY is not set, so no email was sent.');
    }
    console.info(`[email] to=${message.to} subject="${message.subject}"\n${message.text}`);
    return;
  }

  const { error } = await resend.emails.send({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html && { html: message.html }),
  });
  if (error) {
    throw new Error(`Email to ${message.to} failed: ${error.message}`);
  }
}

export function sendEmailAfterResponse(message: EmailMessage) {
  after(async () => {
    try {
      await sendEmail(message);
    } catch (error) {
      console.error('[email] send failed', { subject: message.subject, error });
    }
  });
}
