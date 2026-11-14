import 'server-only';
import { prisma } from '@/server/db';
import { MAX_PINNED_CHATS, muteUntil, type MuteOption } from '@/lib/chat-preferences';
import { ChatError, findChatForMember, visibleTo } from './chat';

const CHAT_NOT_FOUND = 'Chat not found.';
const TOO_MANY_PINS = `You can pin up to ${MAX_PINNED_CHATS} chats.`;

type Settings = { mutedUntil?: Date | null; pinnedAt?: Date | null; archivedAt?: Date | null };

/**
 * Saves this person's settings for a chat. In the building chat their row may not exist yet;
 * it starts from when they joined the building, so no unread message is lost.
 */
async function saveSettings(
  workspaceId: string,
  chatId: string,
  userId: string,
  settings: Settings,
) {
  const chat = await findChatForMember(workspaceId, chatId, userId);
  if (!chat) {
    throw new ChatError(CHAT_NOT_FOUND);
  }
  const membership = await prisma.member.findUniqueOrThrow({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { createdAt: true },
  });
  await prisma.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: chatId, userId } },
    create: { conversationId: chatId, userId, joinedAt: membership.createdAt, ...settings },
    update: settings,
  });
}

export async function muteChat(
  workspaceId: string,
  chatId: string,
  userId: string,
  option: MuteOption | null,
  now = new Date(),
) {
  await saveSettings(workspaceId, chatId, userId, {
    mutedUntil: option ? muteUntil(option, now) : null,
  });
}

export async function pinChat(
  workspaceId: string,
  chatId: string,
  userId: string,
  pinned: boolean,
  now = new Date(),
) {
  if (pinned) {
    const alreadyPinned = await prisma.conversationParticipant.count({
      where: {
        userId,
        pinnedAt: { not: null },
        conversationId: { not: chatId },
        conversation: visibleTo(workspaceId, userId),
      },
    });
    if (alreadyPinned >= MAX_PINNED_CHATS) {
      throw new ChatError(TOO_MANY_PINS);
    }
  }
  await saveSettings(workspaceId, chatId, userId, { pinnedAt: pinned ? now : null });
}

export async function archiveChat(
  workspaceId: string,
  chatId: string,
  userId: string,
  archived: boolean,
  now = new Date(),
) {
  // Archiving unpins, as on WhatsApp, so an archived chat never sits at the top.
  await saveSettings(
    workspaceId,
    chatId,
    userId,
    archived ? { archivedAt: now, pinnedAt: null } : { archivedAt: null },
  );
}
