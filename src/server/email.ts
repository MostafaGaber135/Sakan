import 'server-only';
import { after } from 'next/server';
import { Resend } from 'resend';
import { sendInBatches, type BatchOutcome } from '@/lib/email-batches';
import { emailLogoUrl } from '@/lib/email-layout';
import { EMAIL_LOGO_PNG_BASE64 } from './email-logo';
import { isDemoEmail } from '@/lib/demo';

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
// Bodies carry account codes, so they're only logged in development or on a test server.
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

/** Attach the logo instead of linking it, so it shows even when outside images are blocked. */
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

/** Demo addresses can never receive mail, and the demo must never cause any to be sent. */
function isDeliverable(message: EmailMessage) {
  return !isDemoEmail(message.to);
}

export async function sendEmail(message: EmailMessage) {
  if (!isDeliverable(message)) {
    return;
  }
  if (!resend) {
    logInsteadOfSending(message);
    return;
  }

  const { error } = await resend.emails.send(withInlineLogo(toPayload(message)));
  if (error) {
    throw new Error(`Email "${message.subject}" failed: ${error.message}`);
  }
}

// Resend's batch send can't carry attachments, so each email goes on its own with the logo
// inside, paced under the default limit of 2 requests a second.
const ONE_AT_A_TIME = 1;
const SEND_PAUSE_MS = 550;

async function sendOne(client: Resend, [message]: EmailMessage[]): Promise<BatchOutcome> {
  let error;
  try {
    ({ error } = await client.emails.send(withInlineLogo(toPayload(message))));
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

/** Never throws; returns how many were sent and failed. */
export async function sendEmails(all: EmailMessage[]) {
  const messages = all.filter(isDeliverable);
  if (!resend) {
    messages.forEach(logInsteadOfSending);
    return { sent: messages.length, failed: 0 };
  }

  const client = resend;
  const { sent, failed, errors } = await sendInBatches(messages, (one) => sendOne(client, one), {
    size: ONE_AT_A_TIME,
    pauseMs: SEND_PAUSE_MS,
  });
  if (failed > 0) {
    console.error('[email] some emails failed', { sent, failed, errors });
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
