import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  ChatError,
  countUnreadMessages,
  getBuildingChat,
  listChats,
  startDirectChat,
} from '@/server/services/chat';
import { sendMessage } from '@/server/services/chat-messages';
import { archiveChat, muteChat, pinChat } from '@/server/services/chat-preferences';
import {
  deletePushSubscription,
  listPushTargets,
  savePushSubscription,
} from '@/server/services/push-subscriptions';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function building() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: sara } = await addMember(workspace.id, 'sara@test.com');
  const { user: omar } = await addMember(workspace.id, 'omar@test.com');
  return { workspace, admin, sara, omar };
}

function subscription(name: string) {
  return {
    endpoint: `https://push.example/${name}`,
    keys: { p256dh: `p-${name}`, auth: `a-${name}` },
  };
}

async function settingsOf(chatId: string, userId: string) {
  return prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: chatId, userId } },
  });
}

describe('chat settings', () => {
  it('mutes, pins and archives per person', async () => {
    const { workspace, sara, omar } = await building();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);

    await muteChat(workspace.id, chat.id, sara.id, '8h');
    await pinChat(workspace.id, chat.id, sara.id, true);
    expect(await settingsOf(chat.id, sara.id)).toMatchObject({
      mutedUntil: expect.any(Date),
      pinnedAt: expect.any(Date),
    });
    expect((await settingsOf(chat.id, omar.id))?.mutedUntil).toBeNull();

    await archiveChat(workspace.id, chat.id, sara.id, true);
    expect(await settingsOf(chat.id, sara.id)).toMatchObject({
      archivedAt: expect.any(Date),
      pinnedAt: null,
    });
  });

  it('keeps unread building messages when settings create the row', async () => {
    const { workspace, admin, sara } = await building();
    const chat = await getBuildingChat(workspace.id);
    await sendMessage(chat.id, admin.id, 'Water off at noon');

    await muteChat(workspace.id, chat.id, sara.id, 'always');

    expect(await countUnreadMessages(workspace.id, sara.id)).toBe(1);
  });

  it('allows three pinned chats at most', async () => {
    const { workspace, admin, sara, omar } = await building();
    const { user: hoda } = await addMember(workspace.id, 'hoda@test.com');
    const chats = [
      await startDirectChat(workspace.id, sara.id, omar.id),
      await startDirectChat(workspace.id, sara.id, admin.id),
      await startDirectChat(workspace.id, sara.id, hoda.id),
    ];
    for (const chat of chats) {
      await pinChat(workspace.id, chat.id, sara.id, true);
    }
    const buildingChat = await getBuildingChat(workspace.id);

    await expect(pinChat(workspace.id, buildingChat.id, sara.id, true)).rejects.toBeInstanceOf(
      ChatError,
    );
    await pinChat(workspace.id, chats[0].id, sara.id, true);
  });

  it('refuses chats the person cannot see', async () => {
    const { workspace, admin, sara, omar } = await building();
    const chat = await startDirectChat(workspace.id, sara.id, omar.id);

    await expect(muteChat(workspace.id, chat.id, admin.id, '8h')).rejects.toBeInstanceOf(ChatError);
  });
});

describe('push targets', () => {
  it('notifies everyone in the chat except the author and those who muted it', async () => {
    const { workspace, admin, sara, omar } = await building();
    const chat = await getBuildingChat(workspace.id);
    await savePushSubscription(admin.id, subscription('admin'));
    await savePushSubscription(sara.id, subscription('sara'));
    await savePushSubscription(omar.id, subscription('omar'));
    await muteChat(workspace.id, chat.id, omar.id, '1w');

    const targets = await listPushTargets(chat.id, admin.id);

    expect(targets.map((target) => target.endpoint)).toEqual(['https://push.example/sara']);
  });

  it('moves a shared device to whoever subscribed last, and forgets it on request', async () => {
    const { sara, omar } = await building();
    await savePushSubscription(sara.id, subscription('tablet'));
    await savePushSubscription(omar.id, subscription('tablet'));

    expect(await prisma.pushSubscription.findMany({ select: { userId: true } })).toEqual([
      { userId: omar.id },
    ]);
    await deletePushSubscription(omar.id, subscription('tablet').endpoint);
    expect(await prisma.pushSubscription.count()).toBe(0);
  });
});

describe('listChats with settings', () => {
  it('puts pinned chats first and flags muted and archived ones', async () => {
    const { workspace, admin, sara, omar } = await building();
    const withOmar = await startDirectChat(workspace.id, sara.id, omar.id);
    const withAdmin = await startDirectChat(workspace.id, sara.id, admin.id);
    await sendMessage(withOmar.id, omar.id, 'Older');
    await sendMessage(withAdmin.id, admin.id, 'Newer');

    await pinChat(workspace.id, withOmar.id, sara.id, true);
    await muteChat(workspace.id, withAdmin.id, sara.id, 'always');
    let chats = await listChats(workspace.id, sara.id);
    expect(chats[0].id).toBe(withOmar.id);
    expect(chats.find((chat) => chat.id === withAdmin.id)?.muted).toBe(true);

    await archiveChat(workspace.id, withAdmin.id, sara.id, true);
    chats = await listChats(workspace.id, sara.id);
    expect(chats.find((chat) => chat.id === withAdmin.id)?.archived).toBe(true);

    await sendMessage(withAdmin.id, admin.id, 'Back again');
    chats = await listChats(workspace.id, sara.id);
    expect(chats.find((chat) => chat.id === withAdmin.id)?.archived).toBe(false);
  });
});
