import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { DomainError } from '@/lib/errors';
import { BUILDING_CHAT_KEY, directChatKey, GROUP_MAX_MEMBERS } from '@/lib/chat';

export class ChatError extends DomainError {}

const NOT_A_MEMBER = 'That person is not a member of this building.';
const CHAT_WITH_YOURSELF = 'Pick someone other than yourself.';
const EMPTY_GROUP = 'Add at least one other member to the group.';
const GROUP_TOO_BIG = `A group can have up to ${GROUP_MAX_MEMBERS} members.`;
const ONLY_GROUPS_CAN_BE_LEFT = 'Only group chats can be left.';
const CHAT_NOT_FOUND = 'Chat not found.';

const MESSAGE_PAGE_SIZE = 100;

const PERSON_SELECT = {
  id: true,
  name: true,
  avatarPathname: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const CHAT_INCLUDE = {
  participants: { include: { user: { select: PERSON_SELECT } } },
} satisfies Prisma.ConversationInclude;

async function countMembersAmong(workspaceId: string, userIds: string[]) {
  return prisma.member.count({ where: { workspaceId, userId: { in: userIds } } });
}

/** Runs a create that may race with an identical one; the loser reads the winner's row. */
async function createOnce<Row>(create: () => Promise<Row>, find: () => Promise<Row | null>) {
  try {
    return await create();
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
    const existing = await find();
    if (!existing) {
      throw error;
    }
    return existing;
  }
}

function findByKey(workspaceId: string, uniqueKey: string) {
  return prisma.conversation.findUnique({
    where: { workspaceId_uniqueKey: { workspaceId, uniqueKey } },
  });
}

export async function getBuildingChat(workspaceId: string) {
  const existing = await findByKey(workspaceId, BUILDING_CHAT_KEY);
  if (existing) {
    return existing;
  }
  return createOnce(
    () =>
      prisma.conversation.create({
        data: { workspaceId, kind: 'BUILDING', uniqueKey: BUILDING_CHAT_KEY },
      }),
    () => findByKey(workspaceId, BUILDING_CHAT_KEY),
  );
}

export async function startDirectChat(workspaceId: string, userId: string, otherUserId: string) {
  if (userId === otherUserId) {
    throw new ChatError(CHAT_WITH_YOURSELF);
  }
  if ((await countMembersAmong(workspaceId, [otherUserId])) === 0) {
    throw new ChatError(NOT_A_MEMBER);
  }

  const uniqueKey = directChatKey(userId, otherUserId);
  const existing = await findByKey(workspaceId, uniqueKey);
  if (existing) {
    return existing;
  }
  return createOnce(
    () =>
      prisma.conversation.create({
        data: {
          workspaceId,
          kind: 'DIRECT',
          uniqueKey,
          createdById: userId,
          participants: { create: [{ userId }, { userId: otherUserId }] },
        },
      }),
    () => findByKey(workspaceId, uniqueKey),
  );
}

type GroupInput = { title: string; memberIds: string[] };

async function assertGroupMembers(workspaceId: string, otherIds: string[]) {
  if (otherIds.length === 0) {
    throw new ChatError(EMPTY_GROUP);
  }
  if (otherIds.length + 1 > GROUP_MAX_MEMBERS) {
    throw new ChatError(GROUP_TOO_BIG);
  }
  if ((await countMembersAmong(workspaceId, otherIds)) !== otherIds.length) {
    throw new ChatError(NOT_A_MEMBER);
  }
}

export async function createGroup(workspaceId: string, creatorId: string, input: GroupInput) {
  const otherIds = [...new Set(input.memberIds)].filter((id) => id !== creatorId);
  await assertGroupMembers(workspaceId, otherIds);

  return prisma.conversation.create({
    data: {
      workspaceId,
      kind: 'GROUP',
      title: input.title,
      createdById: creatorId,
      participants: { create: [creatorId, ...otherIds].map((userId) => ({ userId })) },
    },
  });
}

function visibleTo(workspaceId: string, userId: string): Prisma.ConversationWhereInput {
  return {
    workspaceId,
    workspace: { members: { some: { userId } } },
    OR: [{ kind: 'BUILDING' }, { participants: { some: { userId } } }],
  };
}

/** When the newest message among the chats this member can see was sent; cheap to poll. */
export async function latestChatActivity(workspaceId: string, userId: string) {
  const result = await prisma.conversation.aggregate({
    where: visibleTo(workspaceId, userId),
    _max: { lastMessageAt: true },
  });
  return result._max.lastMessageAt;
}

/** The chat when this member may read it, otherwise null. */
export async function findChatForMember(workspaceId: string, chatId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: { id: chatId, ...visibleTo(workspaceId, userId) },
    include: CHAT_INCLUDE,
  });
}

export async function listMessages(chatId: string, options: { after?: Date } = {}) {
  const include = { author: { select: PERSON_SELECT } } satisfies Prisma.ChatMessageInclude;
  if (options.after) {
    return prisma.chatMessage.findMany({
      where: { conversationId: chatId, createdAt: { gt: options.after } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include,
    });
  }
  const newestFirst = await prisma.chatMessage.findMany({
    where: { conversationId: chatId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MESSAGE_PAGE_SIZE,
    include,
  });
  return newestFirst.reverse();
}

function markReadQuery(client: Prisma.TransactionClient, chatId: string, userId: string, at: Date) {
  return client.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: chatId, userId } },
    create: { conversationId: chatId, userId, lastReadAt: at },
    update: { lastReadAt: at },
  });
}

export async function markChatRead(chatId: string, userId: string) {
  await markReadQuery(prisma, chatId, userId, new Date());
}

export async function sendMessage(chatId: string, authorId: string, body: string) {
  return prisma.$transaction(async (transaction) => {
    const message = await transaction.chatMessage.create({
      data: { conversationId: chatId, authorId, body },
    });
    await transaction.conversation.update({
      where: { id: chatId },
      data: { lastMessageAt: message.createdAt },
    });
    await markReadQuery(transaction, chatId, authorId, message.createdAt);
    return message;
  });
}

/** Unread messages per chat: written by others after you last read (or joined) it. */
async function unreadByChat(workspaceId: string, userId: string) {
  const rows = await prisma.$queryRaw<{ conversationId: string; unread: number }[]>`
    SELECT m."conversationId", COUNT(*)::int AS unread
    FROM "ChatMessage" m
    JOIN "Conversation" c ON c."id" = m."conversationId"
    JOIN "Member" mem ON mem."workspaceId" = c."workspaceId" AND mem."userId" = ${userId}
    LEFT JOIN "ConversationParticipant" p
      ON p."conversationId" = c."id" AND p."userId" = ${userId}
    WHERE c."workspaceId" = ${workspaceId}
      AND m."authorId" <> ${userId}
      AND (c."kind" = 'BUILDING' OR p."id" IS NOT NULL)
      AND m."createdAt" > COALESCE(p."lastReadAt", p."joinedAt", mem."createdAt")
    GROUP BY m."conversationId"`;
  return new Map(rows.map((row) => [row.conversationId, row.unread]));
}

export async function countUnreadMessages(workspaceId: string, userId: string) {
  const unread = await unreadByChat(workspaceId, userId);
  return [...unread.values()].reduce((total, count) => total + count, 0);
}

/** Chats with messages first, by latest message; empty ones after, newest first. */
function byActivity(
  first: { lastMessage: { createdAt: Date } | null; createdAt: Date },
  second: { lastMessage: { createdAt: Date } | null; createdAt: Date },
) {
  if (Boolean(first.lastMessage) !== Boolean(second.lastMessage)) {
    return first.lastMessage ? -1 : 1;
  }
  const firstTime = (first.lastMessage?.createdAt ?? first.createdAt).getTime();
  const secondTime = (second.lastMessage?.createdAt ?? second.createdAt).getTime();
  return secondTime - firstTime;
}

export async function listChats(workspaceId: string, userId: string) {
  await getBuildingChat(workspaceId);
  const [chats, unread] = await Promise.all([
    prisma.conversation.findMany({
      where: visibleTo(workspaceId, userId),
      include: {
        ...CHAT_INCLUDE,
        messages: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          include: { author: { select: { id: true, name: true } } },
        },
      },
    }),
    unreadByChat(workspaceId, userId),
  ]);

  return chats
    .map(({ messages, participants, ...chat }) => ({
      ...chat,
      participants: participants.map((participant) => participant.user),
      lastMessage: messages[0] ?? null,
      unread: unread.get(chat.id) ?? 0,
    }))
    .sort(byActivity);
}

export async function leaveGroup(workspaceId: string, chatId: string, userId: string) {
  const chat = await findChatForMember(workspaceId, chatId, userId);
  if (!chat) {
    throw new ChatError(CHAT_NOT_FOUND);
  }
  if (chat.kind !== 'GROUP') {
    throw new ChatError(ONLY_GROUPS_CAN_BE_LEFT);
  }
  await prisma.conversationParticipant.deleteMany({ where: { conversationId: chatId, userId } });
}
