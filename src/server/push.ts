import 'server-only';
import webpush, { WebPushError } from 'web-push';
import { prisma } from '@/server/db';
import { forgetPushEndpoint, listPushTargets } from '@/server/services/push-subscriptions';
import { notificationContent } from '@/lib/chat-notifications';
import { isAllowedPushEndpoint } from '@/lib/push-endpoints';
import { dictionaryFor, parseLocale } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/app-url';
import { chatPath } from '@/lib/paths';
import { isDemoWorkspace } from '@/lib/demo';

/** A message older than this is not worth buzzing a phone for once it comes back online. */
const NOTIFICATION_TTL_SECONDS = 24 * 60 * 60;
const GONE_STATUSES = new Set([404, 410]);
const FIRST_REDIRECT = 300;
const FIRST_CLIENT_ERROR = 400;
/** A stuck push service should not hold the message send open. */
const SEND_TIMEOUT_MS = 10_000;

function readConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

let configured: boolean | undefined;

/** Skipped quietly when the keys are missing. */
export function pushEnabled() {
  if (configured === undefined) {
    const config = readConfig();
    if (config) {
      webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    }
    configured = config !== null;
  }
  return configured;
}

export function pushPublicKey() {
  return readConfig()?.publicKey ?? null;
}

async function loadMessage(messageId: string) {
  return prisma.chatMessage.findUnique({
    where: { id: messageId },
    include: {
      author: { select: { name: true } },
      media: { select: { fileName: true } },
      conversation: { select: { id: true, kind: true, title: true, workspaceId: true } },
    },
  });
}

type Message = NonNullable<Awaited<ReturnType<typeof loadMessage>>>;

function payloadFor(message: Message, locale: string | null) {
  const text = dictionaryFor(parseLocale(locale)).chat;
  const content = notificationContent(
    {
      chatKind: message.conversation.kind,
      chatTitle: message.conversation.title,
      authorName: message.author.name,
      kind: message.kind,
      body: message.body,
      fileName: message.media?.fileName ?? null,
    },
    {
      building: text.building,
      untitledGroup: text.untitledGroup,
      location: text.location.label,
      media: text.media,
      inChat: text.notifications.inChat,
    },
  );
  const { workspaceId, id } = message.conversation;
  return JSON.stringify({ ...content, url: absoluteUrl(chatPath(workspaceId, id)), tag: id });
}

export async function pushNewMessage(messageId: string) {
  if (!pushEnabled()) {
    return;
  }
  try {
    const message = await loadMessage(messageId);
    // Nothing from the demo building ever reaches a phone.
    if (
      !message ||
      message.kind === 'SYSTEM' ||
      isDemoWorkspace(message.conversation.workspaceId)
    ) {
      return;
    }
    const targets = await listPushTargets(message.conversationId, message.authorId);
    await Promise.all(
      targets.map((target) => deliverPush(target, payloadFor(message, target.user.locale))),
    );
  } catch (error) {
    console.error('[push] notification failed', error);
  }
}

type PushTarget = { endpoint: string; p256dh: string; auth: string };
type SendNotification = typeof webpush.sendNotification;

/**
 * Checked again before sending, so a row saved before the check existed never reaches the network.
 * web-push uses a bare https.request, which never follows a redirect: a 3xx comes back as an error,
 * and a push service has no reason to send one, so the endpoint is dropped.
 */
export async function deliverPush(
  target: PushTarget,
  payload: string,
  send: SendNotification = webpush.sendNotification.bind(webpush),
) {
  if (!isAllowedPushEndpoint(target.endpoint)) {
    await forgetPushEndpoint(target.endpoint);
    return 'rejected' as const;
  }
  try {
    await send(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      payload,
      {
        TTL: NOTIFICATION_TTL_SECONDS,
        timeout: SEND_TIMEOUT_MS,
      },
    );
    return 'sent' as const;
  } catch (error) {
    if (error instanceof WebPushError && droppedStatus(error.statusCode)) {
      await forgetPushEndpoint(target.endpoint);
      return 'forgotten' as const;
    }
    throw error;
  }
}

function droppedStatus(status: number) {
  return GONE_STATUSES.has(status) || (status >= FIRST_REDIRECT && status < FIRST_CLIENT_ERROR);
}
