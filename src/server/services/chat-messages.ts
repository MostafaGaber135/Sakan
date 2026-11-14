import 'server-only';
import type { ChatMessageKind, Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { deleteFile } from '@/server/storage';
import { COMPOSER_EMOJIS, REACTION_EMOJIS } from '@/lib/reactions';
import { isValidCoordinates } from '@/lib/chat-location';
import {
  canDeleteForEveryone,
  canEditMessage,
  FORWARD_MAX_CHATS,
  MESSAGE_PAGE_SIZE,
} from '@/lib/chat-messages';
import { ChatError, markReadQuery, PERSON_SELECT, touchChat, visibleTo } from './chat';

const MESSAGE_NOT_FOUND = 'Message not found.';
const CANNOT_EDIT = 'This message can no longer be edited.';
const CANNOT_DELETE_FOR_EVERYONE = 'This message can no longer be deleted for everyone.';
const CANNOT_REACT = 'You cannot react to this message.';
const UNKNOWN_EMOJI = 'Pick one of the offered emojis.';
const CANNOT_FORWARD = 'This message cannot be forwarded.';
const FORWARD_LIMIT = `You can forward a message to up to ${FORWARD_MAX_CHATS} chats at once.`;
const FORWARD_TARGET_MISSING = 'Pick chats you are part of.';
const INVALID_LOCATION = 'That location could not be read. Try again.';

const ALLOWED_REACTIONS: ReadonlySet<string> = new Set([...REACTION_EMOJIS, ...COMPOSER_EMOJIS]);

function messageInclude(viewerId: string) {
  return {
    author: { select: PERSON_SELECT },
    replyTo: {
      select: {
        id: true,
        kind: true,
        body: true,
        deletedAt: true,
        author: { select: { id: true, name: true } },
        media: { select: { fileName: true } },
      },
    },
    media: true,
    location: true,
    reactions: {
      orderBy: { createdAt: 'asc' },
      include: { user: { select: { id: true, name: true } } },
    },
    stars: { where: { userId: viewerId }, select: { id: true } },
  } satisfies Prisma.ChatMessageInclude;
}

export type ChatMessageRow = Prisma.ChatMessageGetPayload<{
  include: ReturnType<typeof messageInclude>;
}>;

type Cursor = { before?: { createdAt: Date; id: string } };

function olderThan(cursor: Cursor['before']): Prisma.ChatMessageWhereInput {
  if (!cursor) {
    return {};
  }
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  };
}

/** A page of messages, oldest first: the newest page, or the one just before a cursor. */
export async function listMessages(chatId: string, viewerId: string, cursor: Cursor = {}) {
  const newestFirst = await prisma.chatMessage.findMany({
    where: {
      conversationId: chatId,
      hiddenFor: { none: { userId: viewerId } },
      ...olderThan(cursor.before),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MESSAGE_PAGE_SIZE + 1,
    include: messageInclude(viewerId),
  });
  const hasOlder = newestFirst.length > MESSAGE_PAGE_SIZE;
  return { messages: newestFirst.slice(0, MESSAGE_PAGE_SIZE).reverse(), hasOlder };
}

/** Text and media messages that still exist; not group events or deleted ones. */
function isLiveMessage(message: { kind: string; deletedAt: Date | null }) {
  return message.kind !== 'SYSTEM' && !message.deletedAt;
}

/** Deletes a stored file once no message (forwarded copies included) points at it any more. */
async function releaseMediaFile(pathname: string) {
  const stillUsed = await prisma.chatMedia.count({ where: { pathname } });
  if (stillUsed === 0) {
    await deleteFile(pathname);
  }
}

export async function findMessage(chatId: string, messageId: string) {
  const message = await prisma.chatMessage.findFirst({
    where: { id: messageId, conversationId: chatId },
    include: { media: true, location: true },
  });
  if (!message) {
    throw new ChatError(MESSAGE_NOT_FOUND);
  }
  return message;
}

export async function assertReplyTarget(chatId: string, replyToId: string | undefined) {
  if (replyToId) {
    await findMessage(chatId, replyToId);
  }
}

type NewMessage = {
  body: string;
  kind?: ChatMessageKind;
  replyToId?: string;
  forwarded?: boolean;
  media?: Omit<Prisma.ChatMediaCreateWithoutMessageInput, 'id'>;
  location?: SharedLocation;
};

export type SharedLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
};

export function insertMessage(
  client: Prisma.TransactionClient,
  chatId: string,
  authorId: string,
  input: NewMessage,
) {
  return client.chatMessage.create({
    data: {
      conversationId: chatId,
      authorId,
      body: input.body,
      kind: input.kind ?? 'TEXT',
      replyToId: input.replyToId,
      forwarded: input.forwarded ?? false,
      media: input.media ? { create: input.media } : undefined,
      location: input.location ? { create: input.location } : undefined,
    },
  });
}

export async function afterSending(
  client: Prisma.TransactionClient,
  chatId: string,
  authorId: string,
  at: Date,
) {
  await client.conversation.update({
    where: { id: chatId },
    data: { lastMessageAt: at, changedAt: at },
  });
  await markReadQuery(client, chatId, authorId, at);
}

export async function sendMessage(
  chatId: string,
  authorId: string,
  body: string,
  replyToId?: string,
) {
  await assertReplyTarget(chatId, replyToId);
  return prisma.$transaction(async (transaction) => {
    const message = await insertMessage(transaction, chatId, authorId, { body, replyToId });
    await afterSending(transaction, chatId, authorId, message.createdAt);
    return message;
  });
}

export async function sendLocationMessage(
  chatId: string,
  authorId: string,
  location: SharedLocation,
  replyToId?: string,
) {
  if (!isValidCoordinates(location)) {
    throw new ChatError(INVALID_LOCATION);
  }
  await assertReplyTarget(chatId, replyToId);
  const { latitude, longitude, accuracyMeters } = location;
  return prisma.$transaction(async (transaction) => {
    const message = await insertMessage(transaction, chatId, authorId, {
      kind: 'LOCATION',
      body: '',
      replyToId,
      location: { latitude, longitude, accuracyMeters },
    });
    await afterSending(transaction, chatId, authorId, message.createdAt);
    return message;
  });
}

export async function editMessage(
  chatId: string,
  messageId: string,
  userId: string,
  body: string,
  now = new Date(),
) {
  const message = await findMessage(chatId, messageId);
  if (!canEditMessage(message, userId, now)) {
    throw new ChatError(CANNOT_EDIT);
  }
  await prisma.$transaction([
    prisma.chatMessage.update({ where: { id: messageId }, data: { body, editedAt: now } }),
    touchChat(prisma, chatId, now),
  ]);
}

export async function deleteMessageForEveryone(
  chatId: string,
  messageId: string,
  userId: string,
  now = new Date(),
) {
  const message = await findMessage(chatId, messageId);
  if (!canDeleteForEveryone(message, userId, now)) {
    throw new ChatError(CANNOT_DELETE_FOR_EVERYONE);
  }
  const media = await prisma.chatMedia.findUnique({ where: { messageId } });
  await prisma.$transaction([
    prisma.chatMessage.update({
      where: { id: messageId },
      data: { body: '', deletedAt: now, editedAt: null },
    }),
    prisma.chatMessageReaction.deleteMany({ where: { messageId } }),
    prisma.chatMedia.deleteMany({ where: { messageId } }),
    prisma.chatLocation.deleteMany({ where: { messageId } }),
    touchChat(prisma, chatId, now),
  ]);
  if (media) {
    await releaseMediaFile(media.pathname);
  }
}

/** Hides a message from this person only; anyone may do it to any message they can see. */
export async function deleteMessageForMe(chatId: string, messageId: string, userId: string) {
  await findMessage(chatId, messageId);
  await prisma.$transaction([
    prisma.chatMessageHidden.upsert({
      where: { messageId_userId: { messageId, userId } },
      create: { messageId, userId },
      update: {},
    }),
    prisma.chatMessageStar.deleteMany({ where: { messageId, userId } }),
  ]);
}

/** Sets this person's one reaction on a message, replaces it, or removes it with null. */
export async function reactToMessage(
  chatId: string,
  messageId: string,
  userId: string,
  emoji: string | null,
) {
  const message = await findMessage(chatId, messageId);
  if (!isLiveMessage(message)) {
    throw new ChatError(CANNOT_REACT);
  }
  if (emoji !== null && !ALLOWED_REACTIONS.has(emoji)) {
    throw new ChatError(UNKNOWN_EMOJI);
  }
  const where = { messageId_userId: { messageId, userId } };
  const change =
    emoji === null
      ? prisma.chatMessageReaction.deleteMany({ where: { messageId, userId } })
      : prisma.chatMessageReaction.upsert({
          where,
          create: { messageId, userId, emoji },
          update: { emoji },
        });
  await prisma.$transaction([change, touchChat(prisma, chatId)]);
}

/** Stars or unstars a message for this person; says whether it is starred now. */
export async function toggleStar(chatId: string, messageId: string, userId: string) {
  const message = await findMessage(chatId, messageId);
  if (!isLiveMessage(message)) {
    throw new ChatError(MESSAGE_NOT_FOUND);
  }
  const removed = await prisma.chatMessageStar.deleteMany({ where: { messageId, userId } });
  if (removed.count > 0) {
    return false;
  }
  await prisma.chatMessageStar.create({ data: { messageId, userId } });
  return true;
}

async function assertForwardTargets(workspaceId: string, userId: string, targetIds: string[]) {
  if (targetIds.length === 0 || targetIds.length > FORWARD_MAX_CHATS) {
    throw new ChatError(FORWARD_LIMIT);
  }
  const visible = await prisma.conversation.count({
    where: { id: { in: targetIds }, ...visibleTo(workspaceId, userId) },
  });
  if (visible !== targetIds.length) {
    throw new ChatError(FORWARD_TARGET_MISSING);
  }
}

function copyOfMedia(media: Prisma.ChatMediaGetPayload<object> | null) {
  if (!media) {
    return undefined;
  }
  const { pathname, contentType, sizeBytes, fileName, width, height, durationMs } = media;
  return { pathname, contentType, sizeBytes, fileName, width, height, durationMs };
}

function copyOfLocation(location: SharedLocation | null) {
  if (!location) {
    return undefined;
  }
  const { latitude, longitude, accuracyMeters } = location;
  return { latitude, longitude, accuracyMeters };
}

export async function forwardMessage(
  workspaceId: string,
  sourceChatId: string,
  messageId: string,
  userId: string,
  targetChatIds: string[],
) {
  const message = await findMessage(sourceChatId, messageId);
  if (!isLiveMessage(message)) {
    throw new ChatError(CANNOT_FORWARD);
  }
  const targets = [...new Set(targetChatIds)];
  await assertForwardTargets(workspaceId, userId, targets);

  return prisma.$transaction(async (transaction) => {
    const copies = [];
    for (const chatId of targets) {
      const copy = await insertMessage(transaction, chatId, userId, {
        body: message.body,
        kind: message.kind,
        forwarded: true,
        media: copyOfMedia(message.media),
        location: copyOfLocation(message.location),
      });
      await afterSending(transaction, chatId, userId, copy.createdAt);
      copies.push(copy);
    }
    return copies;
  });
}

/** This person's starred messages in chats they can still see, newest star first. */
export async function listStarredMessages(workspaceId: string, userId: string) {
  const stars = await prisma.chatMessageStar.findMany({
    where: {
      userId,
      message: {
        deletedAt: null,
        hiddenFor: { none: { userId } },
        conversation: visibleTo(workspaceId, userId),
      },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      message: {
        include: {
          author: { select: PERSON_SELECT },
          media: true,
          conversation: {
            include: {
              participants: { include: { user: { select: { id: true, name: true } } } },
            },
          },
        },
      },
    },
  });
  return stars.map((star) => star.message);
}
