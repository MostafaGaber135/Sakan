import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  ChatError,
  chatAudience,
  countUnreadMessages,
  findChatWorkspaceForMember,
  findChatForMember,
  getBuildingChat,
  latestChatActivity,
  listChats,
  markChatRead,
  recordSeen,
  startDirectChat,
} from '@/server/services/chat';
import { listMessages, sendMessage } from '@/server/services/chat-messages';
import { createGroup, leaveGroup } from '@/server/services/chat-groups';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function buildingWithResidents() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: sara } = await addMember(workspace.id, 'sara@test.com');
  const { user: omar } = await addMember(workspace.id, 'omar@test.com');
  return { workspace, admin, sara, omar };
}

describe('getBuildingChat', () => {
  it('is one shared chat per workspace that every member can open', async () => {
    const { workspace, admin, sara } = await buildingWithResidents();

    const first = await getBuildingChat(workspace.id);
    const second = await getBuildingChat(workspace.id);

    expect(second.id).toBe(first.id);
    expect(await findChatForMember(workspace.id, first.id, sara.id)).not.toBeNull();
    expect(await findChatForMember(workspace.id, first.id, admin.id)).not.toBeNull();
  });
});

describe('startDirectChat', () => {
  it('reuses the same chat whoever starts it', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();

    const fromSara = await startDirectChat(workspace.id, sara.id, omar.id);
    const fromOmar = await startDirectChat(workspace.id, omar.id, sara.id);

    expect(fromOmar.id).toBe(fromSara.id);
  });

  it('refuses yourself and people outside the workspace', async () => {
    const { workspace, sara } = await buildingWithResidents();
    const outsider = await createUser('outsider@test.com');

    await expect(startDirectChat(workspace.id, sara.id, sara.id)).rejects.toBeInstanceOf(ChatError);
    await expect(startDirectChat(workspace.id, sara.id, outsider.id)).rejects.toBeInstanceOf(
      ChatError,
    );
  });

  it('is private to the two people', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);

    expect(await findChatForMember(workspace.id, chat.id, admin.id)).toBeNull();
  });
});

describe('createGroup', () => {
  it('includes the creator and the chosen members only', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();

    const group = await createGroup(workspace.id, sara.id, { title: 'Roof', memberIds: [omar.id] });

    expect(await findChatForMember(workspace.id, group.id, omar.id)).not.toBeNull();
    expect(await findChatForMember(workspace.id, group.id, sara.id)).not.toBeNull();
    expect(await findChatForMember(workspace.id, group.id, admin.id)).toBeNull();
  });

  it('refuses people outside the workspace or an empty group', async () => {
    const { workspace, sara } = await buildingWithResidents();
    const outsider = await createUser('outsider@test.com');

    await expect(
      createGroup(workspace.id, sara.id, { title: 'Roof', memberIds: [outsider.id] }),
    ).rejects.toBeInstanceOf(ChatError);
    await expect(
      createGroup(workspace.id, sara.id, { title: 'Roof', memberIds: [sara.id] }),
    ).rejects.toBeInstanceOf(ChatError);
  });
});

describe('findChatForMember', () => {
  it('hides chats of another workspace', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();
    const other = await createWorkspaceWithAdmin('other-admin@test.com');
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);

    expect(await findChatForMember(other.workspace.id, chat.id, sara.id)).toBeNull();
  });
});

describe('messages and unread counts', () => {
  it('counts what others wrote since you last read, and clears it when read', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);

    await sendMessage(chat.id, sara.id, 'Hello');
    await sendMessage(chat.id, sara.id, 'Are you home?');

    expect(await countUnreadMessages(workspace.id, omar.id)).toBe(2);
    expect(await countUnreadMessages(workspace.id, sara.id)).toBe(0);

    await markChatRead(chat.id, omar.id);
    expect(await countUnreadMessages(workspace.id, omar.id)).toBe(0);
  });

  it('counts building chat messages for members who never opened it', async () => {
    const { workspace, admin, sara } = await buildingWithResidents();
    const building = await getBuildingChat(workspace.id);

    await sendMessage(building.id, admin.id, 'Water is off at noon');

    expect(await countUnreadMessages(workspace.id, sara.id)).toBe(1);
  });

  it('lists messages oldest first, and the page before a cursor', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);
    await sendMessage(chat.id, sara.id, 'One');
    const second = await sendMessage(chat.id, omar.id, 'Two');

    const page = await listMessages(chat.id, sara.id);
    expect(page.messages.map((message) => message.body)).toEqual(['One', 'Two']);
    expect(page.messages[0].author.name).toBe('sara');
    expect(page.hasOlder).toBe(false);

    const older = await listMessages(chat.id, sara.id, { before: second });
    expect(older.messages.map((message) => message.body)).toEqual(['One']);
  });
});

describe('listChats', () => {
  it('shows the building chat and your own chats, newest activity first', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();
    const direct = await startDirectChat(workspace.id, sara.id, omar.id);
    await createGroup(workspace.id, admin.id, { title: 'Staff only', memberIds: [omar.id] });
    await sendMessage(direct.id, omar.id, 'Hi Sara');

    const chats = await listChats(workspace.id, sara.id);

    expect(chats.map((chat) => chat.kind)).toEqual(['DIRECT', 'BUILDING']);
    expect(chats[0]).toMatchObject({ unread: 1, lastMessage: { body: 'Hi Sara' } });
    expect(chats[0].participants.map((participant) => participant.name).sort()).toEqual([
      'omar',
      'sara',
    ]);
  });
});

describe('leaveGroup', () => {
  it('removes you from a group but not from direct chats', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();
    const group = await createGroup(workspace.id, sara.id, { title: 'Roof', memberIds: [omar.id] });
    const direct = await startDirectChat(workspace.id, sara.id, omar.id);

    await leaveGroup(workspace.id, group.id, omar.id);

    expect(await findChatForMember(workspace.id, group.id, omar.id)).toBeNull();
    await expect(leaveGroup(workspace.id, direct.id, omar.id)).rejects.toBeInstanceOf(ChatError);
    expect(
      await prisma.conversationParticipant.count({ where: { conversationId: group.id } }),
    ).toBe(1);
  });
});

describe('latestChatActivity', () => {
  it('moves when a chat you can see gets a message, and ignores chats you cannot see', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();
    const before = await latestChatActivity(workspace.id, sara.id);

    const hidden = await startDirectChat(workspace.id, admin.id, omar.id);
    await sendMessage(hidden.id, admin.id, 'Private');
    expect(await latestChatActivity(workspace.id, sara.id)).toEqual(before);

    const mine = await startDirectChat(workspace.id, omar.id, sara.id);
    const message = await sendMessage(mine.id, omar.id, 'Hi');
    expect(await latestChatActivity(workspace.id, sara.id)).toEqual(message.createdAt);
  });

  it('tells nothing to someone outside the workspace', async () => {
    const { workspace, sara } = await buildingWithResidents();
    const outsider = await createUser('outsider@test.com');
    const building = await getBuildingChat(workspace.id);
    await sendMessage(building.id, sara.id, 'Hello');

    expect(await latestChatActivity(workspace.id, outsider.id)).toBeNull();
  });
});

describe('markChatRead', () => {
  it('says whether it read anything new, and only then counts as a change', async () => {
    const { workspace, sara, omar } = await buildingWithResidents();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);
    await sendMessage(chat.id, sara.id, 'Hi');

    expect(await markChatRead(chat.id, omar.id)).toBe(true);
    const changedAfterRead = await latestChatActivity(workspace.id, omar.id);

    expect(await markChatRead(chat.id, omar.id)).toBe(false);
    expect(await latestChatActivity(workspace.id, omar.id)).toEqual(changedAfterRead);
  });
});

describe('chatAudience', () => {
  it('is everyone in the building for its chat, and only the members otherwise', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();
    const building = await getBuildingChat(workspace.id);
    const direct = await startDirectChat(workspace.id, sara.id, omar.id);

    expect((await chatAudience(building.id)).sort()).toEqual([admin.id, sara.id, omar.id].sort());
    expect((await chatAudience(direct.id)).sort()).toEqual([sara.id, omar.id].sort());
  });
});

describe('findChatWorkspaceForMember', () => {
  it('finds the workspace only for people who may read the chat', async () => {
    const { workspace, admin, sara, omar } = await buildingWithResidents();
    const direct = await startDirectChat(workspace.id, sara.id, omar.id);

    expect(await findChatWorkspaceForMember(direct.id, sara.id)).toBe(workspace.id);
    expect(await findChatWorkspaceForMember(direct.id, admin.id)).toBeNull();
  });
});

describe('recordSeen', () => {
  it('writes the time at most once a minute', async () => {
    const { sara } = await buildingWithResidents();
    const first = new Date(Date.UTC(2026, 10, 12, 10, 0, 0));

    await recordSeen(sara.id, first);
    await recordSeen(sara.id, new Date(first.getTime() + 30 * 1000));
    expect((await prisma.user.findUniqueOrThrow({ where: { id: sara.id } })).lastSeenAt).toEqual(
      first,
    );

    const later = new Date(first.getTime() + 90 * 1000);
    await recordSeen(sara.id, later);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: sara.id } })).lastSeenAt).toEqual(
      later,
    );
  });
});
