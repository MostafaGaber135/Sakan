import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { deleteFile, storeFile } from '@/server/storage';
import { ChatError, findChatForMember } from '@/server/services/chat';
import {
  addGroupMembers,
  createGroup,
  getViewableGroupPhoto,
  leaveGroup,
  removeGroupMember,
  removeGroupPhoto,
  setGroupAdmin,
  updateGroupInfo,
  updateGroupPhoto,
} from '@/server/services/chat-groups';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

vi.mock('@/server/storage', () => ({
  storeFile: vi.fn(async (pathname: string) => pathname),
  readFile: vi.fn(),
  deleteFile: vi.fn(async () => undefined),
}));

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(storeFile).mockClear();
  vi.mocked(deleteFile).mockClear();
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngBytes() {
  const bytes = new Uint8Array(64);
  bytes.set(PNG_SIGNATURE);
  return bytes;
}

async function groupOfThree() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: sara } = await addMember(workspace.id, 'sara@test.com');
  const { user: omar } = await addMember(workspace.id, 'omar@test.com');
  const group = await createGroup(workspace.id, sara.id, {
    title: 'Roof',
    memberIds: [omar.id],
  });
  return { workspace, admin, sara, omar, group };
}

async function eventsOf(chatId: string) {
  const rows = await prisma.chatMessage.findMany({
    where: { conversationId: chatId, kind: 'SYSTEM' },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((row) => (row.event as { type: string }).type);
}

async function roleOf(chatId: string, userId: string) {
  const row = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: chatId, userId } },
  });
  return row?.role ?? null;
}

describe('createGroup', () => {
  it('makes the creator admin and records the creation', async () => {
    const { group, sara, omar } = await groupOfThree();

    expect(await roleOf(group.id, sara.id)).toBe('ADMIN');
    expect(await roleOf(group.id, omar.id)).toBe('MEMBER');
    expect(await eventsOf(group.id)).toEqual(['created']);
  });
});

describe('members', () => {
  it('lets an admin add and remove members, recording both', async () => {
    const { workspace, group, admin, sara, omar } = await groupOfThree();

    await addGroupMembers(workspace.id, group.id, sara.id, [admin.id]);
    expect(await findChatForMember(workspace.id, group.id, admin.id)).not.toBeNull();

    await removeGroupMember(workspace.id, group.id, sara.id, omar.id);
    expect(await findChatForMember(workspace.id, group.id, omar.id)).toBeNull();
    expect(await eventsOf(group.id)).toEqual(['created', 'added', 'removed']);
  });

  it('refuses non-admins, outsiders and removing yourself', async () => {
    const { workspace, group, admin, sara, omar } = await groupOfThree();
    const outsider = await createUser('outsider@test.com');

    await expect(
      addGroupMembers(workspace.id, group.id, omar.id, [admin.id]),
    ).rejects.toBeInstanceOf(ChatError);
    await expect(
      addGroupMembers(workspace.id, group.id, sara.id, [outsider.id]),
    ).rejects.toBeInstanceOf(ChatError);
    await expect(
      removeGroupMember(workspace.id, group.id, sara.id, sara.id),
    ).rejects.toBeInstanceOf(ChatError);
  });

  it('lets an admin make another member admin', async () => {
    const { workspace, group, sara, omar } = await groupOfThree();

    await setGroupAdmin(workspace.id, group.id, sara.id, omar.id, true);
    expect(await roleOf(group.id, omar.id)).toBe('ADMIN');

    await setGroupAdmin(workspace.id, group.id, omar.id, sara.id, false);
    expect(await roleOf(group.id, sara.id)).toBe('MEMBER');
  });
});

describe('leaveGroup', () => {
  it('hands admin to the longest-standing member when the last admin leaves', async () => {
    const { workspace, group, sara, omar } = await groupOfThree();

    await leaveGroup(workspace.id, group.id, sara.id);

    expect(await roleOf(group.id, sara.id)).toBeNull();
    expect(await roleOf(group.id, omar.id)).toBe('ADMIN');
    expect(await eventsOf(group.id)).toEqual(['created', 'left']);
  });
});

describe('group info', () => {
  it('records a rename and a new description as separate events', async () => {
    const { workspace, group, sara } = await groupOfThree();

    await updateGroupInfo(workspace.id, group.id, sara.id, {
      title: 'Roof works',
      description: 'Weekly updates',
    });
    await updateGroupInfo(workspace.id, group.id, sara.id, {
      title: 'Roof works',
      description: 'Weekly updates',
    });

    const updated = await prisma.conversation.findUniqueOrThrow({ where: { id: group.id } });
    expect(updated).toMatchObject({ title: 'Roof works', description: 'Weekly updates' });
    expect(await eventsOf(group.id)).toEqual(['created', 'renamed', 'description']);
  });

  it('stores a photo only members can see, and removes the old one', async () => {
    const { workspace, group, sara, omar, admin } = await groupOfThree();

    await updateGroupPhoto(workspace.id, group.id, sara.id, pngBytes());
    const first = await getViewableGroupPhoto(workspace.id, group.id, omar.id);
    expect(first).toMatch(/^chats\//);
    expect(await getViewableGroupPhoto(workspace.id, group.id, admin.id)).toBeNull();

    await removeGroupPhoto(workspace.id, group.id, sara.id);
    expect(deleteFile).toHaveBeenCalledWith(first);
    expect(await getViewableGroupPhoto(workspace.id, group.id, omar.id)).toBeNull();
  });

  it('refuses changes from non-admins', async () => {
    const { workspace, group, omar } = await groupOfThree();

    await expect(
      updateGroupInfo(workspace.id, group.id, omar.id, { title: 'Mine', description: '' }),
    ).rejects.toBeInstanceOf(ChatError);
  });
});
