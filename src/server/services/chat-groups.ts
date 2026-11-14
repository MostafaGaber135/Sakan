import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { deleteFile, storeFile } from '@/server/storage';
import { GROUP_MAX_MEMBERS } from '@/lib/chat';
import type { ChatEvent } from '@/lib/chat-messages';
import { checkImage, imagePathname } from '@/lib/files';
import { ChatError, countMembersAmong, findChatForMember, NOT_A_MEMBER, touchChat } from './chat';

const EMPTY_GROUP = 'Add at least one other member to the group.';
const GROUP_TOO_BIG = `A group can have up to ${GROUP_MAX_MEMBERS} members.`;
const CHAT_NOT_FOUND = 'Chat not found.';
const ONLY_GROUPS = 'Only group chats can be changed this way.';
const ADMINS_ONLY = 'Only group admins can do that.';
const NOT_IN_GROUP = 'That person is not in this group.';
const ALREADY_IN_GROUP = 'Everyone you picked is already in the group.';
const REMOVE_YOURSELF = 'Use "Leave group" to leave it yourself.';

type Client = Prisma.TransactionClient;

/** Writes a group event into the chat as a system message, like "Sara added Omar". */
async function recordEvent(client: Client, chatId: string, actorId: string, event: ChatEvent) {
  const message = await client.chatMessage.create({
    data: { conversationId: chatId, authorId: actorId, kind: 'SYSTEM', body: '', event },
  });
  await client.conversation.update({
    where: { id: chatId },
    data: { lastMessageAt: message.createdAt, changedAt: message.createdAt },
  });
}

async function findGroup(workspaceId: string, chatId: string, userId: string) {
  const chat = await findChatForMember(workspaceId, chatId, userId);
  if (!chat) {
    throw new ChatError(CHAT_NOT_FOUND);
  }
  if (chat.kind !== 'GROUP') {
    throw new ChatError(ONLY_GROUPS);
  }
  return chat;
}

type Group = Awaited<ReturnType<typeof findGroup>>;

function isAdmin(group: Group, userId: string) {
  return group.participants.some((person) => person.userId === userId && person.role === 'ADMIN');
}

/** The group, when this member is one of its admins. */
async function findGroupAsAdmin(workspaceId: string, chatId: string, userId: string) {
  const group = await findGroup(workspaceId, chatId, userId);
  if (!isAdmin(group, userId)) {
    throw new ChatError(ADMINS_ONLY);
  }
  return group;
}

async function assertWorkspaceMembers(workspaceId: string, userIds: string[]) {
  if ((await countMembersAmong(workspaceId, userIds)) !== userIds.length) {
    throw new ChatError(NOT_A_MEMBER);
  }
}

function assertGroupSize(size: number) {
  if (size > GROUP_MAX_MEMBERS) {
    throw new ChatError(GROUP_TOO_BIG);
  }
}

type GroupInput = { title: string; memberIds: string[] };

export async function createGroup(workspaceId: string, creatorId: string, input: GroupInput) {
  const otherIds = [...new Set(input.memberIds)].filter((id) => id !== creatorId);
  if (otherIds.length === 0) {
    throw new ChatError(EMPTY_GROUP);
  }
  assertGroupSize(otherIds.length + 1);
  await assertWorkspaceMembers(workspaceId, otherIds);

  return prisma.$transaction(async (transaction) => {
    const group = await transaction.conversation.create({
      data: {
        workspaceId,
        kind: 'GROUP',
        title: input.title,
        createdById: creatorId,
        participants: {
          create: [{ userId: creatorId, role: 'ADMIN' }, ...otherIds.map((userId) => ({ userId }))],
        },
      },
    });
    await recordEvent(transaction, group.id, creatorId, { type: 'created', title: input.title });
    return group;
  });
}

export async function addGroupMembers(
  workspaceId: string,
  chatId: string,
  actorId: string,
  userIds: string[],
) {
  const group = await findGroupAsAdmin(workspaceId, chatId, actorId);
  const present = new Set(group.participants.map((person) => person.userId));
  const newIds = [...new Set(userIds)].filter((id) => !present.has(id));
  if (newIds.length === 0) {
    throw new ChatError(ALREADY_IN_GROUP);
  }
  assertGroupSize(present.size + newIds.length);
  await assertWorkspaceMembers(workspaceId, newIds);

  await prisma.$transaction(async (transaction) => {
    await transaction.conversationParticipant.createMany({
      data: newIds.map((userId) => ({ conversationId: chatId, userId })),
    });
    await recordEvent(transaction, chatId, actorId, { type: 'added', userIds: newIds });
  });
}

export async function removeGroupMember(
  workspaceId: string,
  chatId: string,
  actorId: string,
  userId: string,
) {
  if (actorId === userId) {
    throw new ChatError(REMOVE_YOURSELF);
  }
  const group = await findGroupAsAdmin(workspaceId, chatId, actorId);
  if (!group.participants.some((person) => person.userId === userId)) {
    throw new ChatError(NOT_IN_GROUP);
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.conversationParticipant.deleteMany({
      where: { conversationId: chatId, userId },
    });
    await recordEvent(transaction, chatId, actorId, { type: 'removed', userIds: [userId] });
  });
}

export async function setGroupAdmin(
  workspaceId: string,
  chatId: string,
  actorId: string,
  userId: string,
  admin: boolean,
) {
  const group = await findGroupAsAdmin(workspaceId, chatId, actorId);
  if (!group.participants.some((person) => person.userId === userId)) {
    throw new ChatError(NOT_IN_GROUP);
  }
  await prisma.$transaction([
    prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId: chatId, userId } },
      data: { role: admin ? 'ADMIN' : 'MEMBER' },
    }),
    touchChat(prisma, chatId),
  ]);
}

/** A group never stays without an admin: the longest-standing member takes over. */
async function keepAnAdmin(client: Client, chatId: string) {
  const admins = await client.conversationParticipant.count({
    where: { conversationId: chatId, role: 'ADMIN' },
  });
  if (admins > 0) {
    return;
  }
  const oldest = await client.conversationParticipant.findFirst({
    where: { conversationId: chatId },
    orderBy: { joinedAt: 'asc' },
  });
  if (oldest) {
    await client.conversationParticipant.update({
      where: { id: oldest.id },
      data: { role: 'ADMIN' },
    });
  }
}

export async function leaveGroup(workspaceId: string, chatId: string, userId: string) {
  await findGroup(workspaceId, chatId, userId);
  await prisma.$transaction(async (transaction) => {
    await transaction.conversationParticipant.deleteMany({
      where: { conversationId: chatId, userId },
    });
    await recordEvent(transaction, chatId, userId, { type: 'left' });
    await keepAnAdmin(transaction, chatId);
  });
}

type GroupInfo = { title: string; description: string };

export async function updateGroupInfo(
  workspaceId: string,
  chatId: string,
  actorId: string,
  info: GroupInfo,
) {
  const group = await findGroupAsAdmin(workspaceId, chatId, actorId);
  const description = info.description || null;
  const renamed = info.title !== group.title;
  const described = description !== group.description;
  if (!renamed && !described) {
    return;
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.conversation.update({
      where: { id: chatId },
      data: { title: info.title, description },
    });
    if (renamed) {
      await recordEvent(transaction, chatId, actorId, { type: 'renamed', title: info.title });
    }
    if (described) {
      await recordEvent(transaction, chatId, actorId, { type: 'description' });
    }
  });
}

async function setGroupPhoto(chatId: string, actorId: string, pathname: string | null) {
  const previous = await prisma.$transaction(async (transaction) => {
    const before = await transaction.conversation.findUniqueOrThrow({ where: { id: chatId } });
    await transaction.conversation.update({
      where: { id: chatId },
      data: { photoPathname: pathname },
    });
    await recordEvent(transaction, chatId, actorId, { type: pathname ? 'photo' : 'photoRemoved' });
    return before.photoPathname;
  });
  if (previous) {
    await deleteFile(previous);
  }
}

export async function updateGroupPhoto(
  workspaceId: string,
  chatId: string,
  actorId: string,
  bytes: Uint8Array,
) {
  await findGroupAsAdmin(workspaceId, chatId, actorId);
  const image = checkImage(bytes);
  if (!image.ok) {
    throw new ChatError(image.error);
  }
  const pathname = imagePathname(`chats/${chatId}`, image.contentType);
  await storeFile(pathname, bytes, image.contentType);
  await setGroupPhoto(chatId, actorId, pathname);
}

export async function removeGroupPhoto(workspaceId: string, chatId: string, actorId: string) {
  const group = await findGroupAsAdmin(workspaceId, chatId, actorId);
  if (group.photoPathname) {
    await setGroupPhoto(chatId, actorId, null);
  }
}

/** The stored photo of a group this member is in, or null. */
export async function getViewableGroupPhoto(workspaceId: string, chatId: string, userId: string) {
  const chat = await findChatForMember(workspaceId, chatId, userId);
  return chat?.kind === 'GROUP' ? chat.photoPathname : null;
}
