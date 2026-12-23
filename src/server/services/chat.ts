import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { DomainError } from '@/lib/errors';
import { BUILDING_CHAT_KEY, directChatKey } from '@/lib/chat';
import { byPinThenActivity, isArchived, isMuted } from '@/lib/chat-preferences';
import { isDemoUserId } from '@/lib/demo';

export class ChatError extends DomainError {}

export const NOT_A_MEMBER = 'That person is not a member of this building.';
const CHAT_WITH_YOURSELF = 'Pick someone other than yourself.';

export const PERSON_SELECT = {
  id: true,
  name: true,
  avatarPathname: true,
  updatedAt: true,
  lastSeenAt: true,
} satisfies Prisma.UserSelect;

const CHAT_INCLUDE = {
  participants: {
    include: { user: { select: PERSON_SELECT } },
    orderBy: { joinedAt: 'asc' },
  },
} satisfies Prisma.ConversationInclude;

export async function countMembersAmong(workspaceId: string, userIds: string[]) {
  return prisma.member.count({ where: { workspaceId, userId: { in: userIds } } });
}

/** If two identical creates race, the loser reads the winner's row. */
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

export function visibleTo(workspaceId: string, userId: string): Prisma.ConversationWhereInput {
  return {
    workspaceId,
    workspace: { members: { some: { userId } } },
    OR: [{ kind: 'BUILDING' }, { participants: { some: { userId } } }],
  };
}

export function touchChat(client: Prisma.TransactionClient, chatId: string, at = new Date()) {
  return client.conversation.update({ where: { id: chatId }, data: { changedAt: at } });
}

export async function latestChatActivity(workspaceId: string, userId: string) {
  const result = await prisma.conversation.aggregate({
    where: visibleTo(workspaceId, userId),
    _max: { changedAt: true },
  });
  return result._max.changedAt;
}

export async function findChatForMember(workspaceId: string, chatId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: { id: chatId, ...visibleTo(workspaceId, userId) },
    include: CHAT_INCLUDE,
  });
}

export type ChatForMember = NonNullable<Awaited<ReturnType<typeof findChatForMember>>>;

export function markReadQuery(
  client: Prisma.TransactionClient,
  chatId: string,
  userId: string,
  at: Date,
) {
  return client.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: chatId, userId } },
    create: { conversationId: chatId, userId, lastReadAt: at },
    update: { lastReadAt: at },
  });
}

/** If that read anything new the chat counts as changed, so senders' read ticks update. */
export async function markChatRead(chatId: string, userId: string, now = new Date()) {
  // A shared demo account must not leave read marks for the next visitor.
  if (isDemoUserId(userId)) {
    return false;
  }
  const [chat, before] = await Promise.all([
    prisma.conversation.findUniqueOrThrow({ where: { id: chatId } }),
    prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: chatId, userId } },
    }),
  ]);
  const readSomethingNew = !before?.lastReadAt || before.lastReadAt < chat.lastMessageAt;
  await prisma.$transaction([
    markReadQuery(prisma, chatId, userId, now),
    ...(readSomethingNew ? [touchChat(prisma, chatId, now)] : []),
  ]);
  return readSomethingNew;
}

export async function chatAudience(chatId: string) {
  const chat = await prisma.conversation.findUnique({
    where: { id: chatId },
    select: {
      kind: true,
      workspace: { select: { members: { select: { userId: true } } } },
      participants: { select: { userId: true } },
    },
  });
  if (!chat) {
    return [];
  }
  const people = chat.kind === 'BUILDING' ? chat.workspace.members : chat.participants;
  return people.map((person) => person.userId);
}

export async function findChatWorkspaceForMember(chatId: string, userId: string) {
  const chat = await prisma.conversation.findUnique({
    where: { id: chatId },
    select: { workspaceId: true },
  });
  if (!chat) {
    return null;
  }
  return (await findChatForMember(chat.workspaceId, chatId, userId)) ? chat.workspaceId : null;
}

const SEEN_PRECISION_MS = 60 * 1000;

/** Written at most once a minute. */
export async function recordSeen(userId: string, now = new Date()) {
  if (isDemoUserId(userId)) {
    return;
  }
  await prisma.user.updateMany({
    where: {
      id: userId,
      OR: [
        { lastSeenAt: null },
        { lastSeenAt: { lt: new Date(now.getTime() - SEEN_PRECISION_MS) } },
      ],
    },
    data: { lastSeenAt: now },
  });
}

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
      AND m."kind" <> 'SYSTEM'
      AND (c."kind" = 'BUILDING' OR p."id" IS NOT NULL)
      AND m."createdAt" > COALESCE(p."lastReadAt", p."joinedAt", mem."createdAt")
      AND NOT EXISTS (
        SELECT 1 FROM "ChatMessageHidden" h WHERE h."messageId" = m."id" AND h."userId" = ${userId}
      )
    GROUP BY m."conversationId"`;
  return new Map(rows.map((row) => [row.conversationId, row.unread]));
}

export async function countUnreadMessages(workspaceId: string, userId: string) {
  const unread = await unreadByChat(workspaceId, userId);
  return [...unread.values()].reduce((total, count) => total + count, 0);
}

type Ordered = { lastMessage: { createdAt: Date } | null; createdAt: Date; pinnedAt: Date | null };

function byPinAndActivity(first: Ordered, second: Ordered) {
  if (first.pinnedAt || second.pinnedAt) {
    return byPinThenActivity(
      { pinnedAt: first.pinnedAt, activityAt: first.createdAt },
      { pinnedAt: second.pinnedAt, activityAt: second.createdAt },
    );
  }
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
          where: { hiddenFor: { none: { userId } } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          include: {
            author: { select: { id: true, name: true } },
            media: { select: { fileName: true } },
          },
        },
      },
    }),
    unreadByChat(workspaceId, userId),
  ]);

  const now = new Date();
  return chats
    .map(({ messages, participants, ...chat }) => {
      const mine = participants.find((participant) => participant.userId === userId);
      const lastMessage = messages[0] ?? null;
      return {
        ...chat,
        participants: participants.map((participant) => participant.user),
        lastMessage,
        unread: unread.get(chat.id) ?? 0,
        muted: isMuted(mine?.mutedUntil ?? null, now),
        pinnedAt: mine?.pinnedAt ?? null,
        archived: isArchived(mine?.archivedAt ?? null, lastMessage?.createdAt ?? null),
      };
    })
    .sort(byPinAndActivity);
}
