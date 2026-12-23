import 'server-only';
import { prisma } from '@/server/db';
import { isMuted } from '@/lib/chat-preferences';
import { chatAudience } from './chat';
import { isDemoUserId } from '@/lib/demo';

export type BrowserSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };

/** A shared device follows whoever signed in last. */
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

export async function forgetPushEndpoint(endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
}

export async function listPushTargets(chatId: string, authorId: string, now = new Date()) {
  // Demo accounts are shared and must never get a notification.
  const audience = (await chatAudience(chatId)).filter(
    (userId) => userId !== authorId && !isDemoUserId(userId),
  );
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
