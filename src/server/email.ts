// Sends plain-text email through Resend, or logs it when no API key is set (local development).
// Build the content with `@/lib/emails` and pass it to `sendEmail`.
import 'server-only';
import { Resend } from 'resend';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM ?? 'Sakan <onboarding@resend.dev>';
const resend = apiKey ? new Resend(apiKey) : null;

export async function sendEmail(message: EmailMessage) {
  if (!resend) {
    console.info(`[email] to=${message.to} subject="${message.subject}"\n${message.text}`);
    return;
  }

  const { error } = await resend.emails.send({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
  if (error) {
    throw new Error(`Email to ${message.to} failed: ${error.message}`);
  }
}
