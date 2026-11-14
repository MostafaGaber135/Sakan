import 'server-only';
import { prisma } from '@/server/db';
import { isMuted } from '@/lib/chat-preferences';
import { chatAudience } from './chat';

export type BrowserSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Remembers a browser that asked for notifications; a shared device follows whoever signed in last. */
export async function savePushSubscription(userId: string, subscription: BrowserSubscription) {
  const { endpoint, keys } = subscription;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth },
    update: { userId, p256dh: keys.p256dh, auth: keys.auth },
  });
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

/** A subscription the push service no longer knows; dropped so it is not tried again. */
export async function forgetPushEndpoint(endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
}

/** The devices to notify about a new message: everyone in the chat but its author and those who muted it. */
export async function listPushTargets(chatId: string, authorId: string, now = new Date()) {
  const audience = (await chatAudience(chatId)).filter((userId) => userId !== authorId);
  if (audience.length === 0) {
    return [];
  }
  const muted = await prisma.conversationParticipant.findMany({
    where: { conversationId: chatId, userId: { in: audience }, mutedUntil: { not: null } },
    select: { userId: true, mutedUntil: true },
  });
  const silenced = new Set(
    muted.filter((row) => isMuted(row.mutedUntil, now)).map((row) => row.userId),
  );
  return prisma.pushSubscription.findMany({
    where: { userId: { in: audience.filter((userId) => !silenced.has(userId)) } },
    include: { user: { select: { id: true, locale: true } } },
  });
}
