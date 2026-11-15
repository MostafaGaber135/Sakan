import 'server-only';
import { after } from 'next/server';
import { Resend } from 'resend';
import { sendInBatches, type BatchOutcome } from '@/lib/email-batches';
import { emailLogoUrl } from '@/lib/email-layout';
import { EMAIL_LOGO_PNG_BASE64 } from './email-logo';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const RATE_LIMITED_STATUS = 429;

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM ?? 'Sakan <onboarding@resend.dev>';
const resend = apiKey ? new Resend(apiKey) : null;
const isProduction = process.env.NODE_ENV === 'production';
// Bodies carry sign-in and reset links, so they reach the log only in development or a test server.
const logBodies = !isProduction || process.env.EMAIL_LOG_BODIES === 'true';

function logInsteadOfSending(message: EmailMessage) {
  if (isProduction && !logBodies) {
    console.warn(`[email] RESEND_API_KEY is not set, so "${message.subject}" was not sent.`);
    return;
  }
  console.info(`[email] to=${message.to} subject="${message.subject}"\n${message.text}`);
}

function toPayload(message: EmailMessage) {
  return {
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html && { html: message.html }),
  };
}

const LOGO_CONTENT_ID = 'sakan-logo';

type Payload = ReturnType<typeof toPayload>;

/**
 * Sends the logo inside the email rather than as a link, so it shows even when the mail client
 * blocks outside images. Batch sends cannot carry attachments, so they keep the link.
 */
export function withInlineLogo(payload: Payload) {
  const logoUrl = emailLogoUrl();
  if (!payload.html?.includes(logoUrl)) {
    return payload;
  }
  return {
    ...payload,
    html: payload.html.replaceAll(logoUrl, `cid:${LOGO_CONTENT_ID}`),
    attachments: [
      {
        filename: 'sakan.png',
        content: Buffer.from(EMAIL_LOGO_PNG_BASE64, 'base64'),
        contentType: 'image/png',
        contentId: LOGO_CONTENT_ID,
      },
    ],
  };
}

export async function sendEmail(message: EmailMessage) {
  if (!resend) {
    logInsteadOfSending(message);
    return;
  }

  const { error } = await resend.emails.send(withInlineLogo(toPayload(message)));
  if (error) {
    throw new Error(`Email "${message.subject}" failed: ${error.message}`);
  }
}

async function sendBatch(client: Resend, batch: EmailMessage[]): Promise<BatchOutcome> {
  let error;
  try {
    ({ error } = await client.batch.send(batch.map(toPayload)));
  } catch (thrown) {
    return { ok: false, rateLimited: false, message: String(thrown) };
  }
  if (!error) {
    return { ok: true };
  }
  return {
    ok: false,
    rateLimited: error.statusCode === RATE_LIMITED_STATUS || error.name === 'rate_limit_exceeded',
    message: error.message,
  };
}

/** Sends many emails in provider batches. Returns how many were sent and failed; never throws. */
export async function sendEmails(messages: EmailMessage[]) {
  if (!resend) {
    messages.forEach(logInsteadOfSending);
    return { sent: messages.length, failed: 0 };
  }

  const client = resend;
  const { sent, failed, errors } = await sendInBatches(messages, (batch) =>
    sendBatch(client, batch),
  );
  if (failed > 0) {
    console.error('[email] batch send failed', { sent, failed, errors });
  }
  return { sent, failed };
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
