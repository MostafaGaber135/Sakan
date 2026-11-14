import 'server-only';
import webpush, { WebPushError } from 'web-push';
import { prisma } from '@/server/db';
import { forgetPushEndpoint, listPushTargets } from '@/server/services/push-subscriptions';
import { notificationContent } from '@/lib/chat-notifications';
import { dictionaryFor, parseLocale } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/app-url';
import { chatPath } from '@/lib/paths';

/** A message older than this is not worth buzzing a phone for once it comes back online. */
const NOTIFICATION_TTL_SECONDS = 24 * 60 * 60;
/** The push service answers these when a subscription is gone for good. */
const GONE_STATUSES = new Set([404, 410]);

function readConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

let configured: boolean | undefined;

/** Whether notifications are set up; they are skipped quietly when the keys are missing. */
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

/** The public key the browser subscribes with, or null when notifications are not set up. */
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

/** Sends a phone or desktop notification for a new message to everyone who should get one. */
export async function pushNewMessage(messageId: string) {
  if (!pushEnabled()) {
    return;
  }
  try {
    const message = await loadMessage(messageId);
    if (!message || message.kind === 'SYSTEM') {
      return;
    }
    const targets = await listPushTargets(message.conversationId, message.authorId);
    await Promise.all(
      targets.map(async (target) => {
        try {
          await webpush.sendNotification(
            { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
            payloadFor(message, target.user.locale),
            { TTL: NOTIFICATION_TTL_SECONDS },
          );
        } catch (error) {
          if (error instanceof WebPushError && GONE_STATUSES.has(error.statusCode)) {
            await forgetPushEndpoint(target.endpoint);
            return;
          }
          throw error;
        }
      }),
    );
  } catch (error) {
    console.error('[push] notification failed', error);
  }
}
