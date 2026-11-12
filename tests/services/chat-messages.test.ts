import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { ChatError, countUnreadMessages, startDirectChat } from '@/server/services/chat';
import {
  deleteMessageForEveryone,
  deleteMessageForMe,
  editMessage,
  forwardMessage,
  listMessages,
  listStarredMessages,
  reactToMessage,
  sendLocationMessage,
  sendMessage,
  toggleStar,
} from '@/server/services/chat-messages';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

const MINUTE_MS = 60 * 1000;
const later = (from: Date, minutes: number) => new Date(from.getTime() + minutes * MINUTE_MS);

async function directChat() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: sara } = await addMember(workspace.id, 'sara@test.com');
  const { user: omar } = await addMember(workspace.id, 'omar@test.com');
  const chat = await startDirectChat(workspace.id, sara.id, omar.id);
  return { workspace, admin, sara, omar, chat };
}

async function bodiesFor(chatId: string, viewerId: string) {
  const page = await listMessages(chatId, viewerId);
  return page.messages.map((message) => message.body);
}

describe('replies', () => {
  it('quotes a message from the same chat only', async () => {
    const { workspace, admin, sara, omar, chat } = await directChat();
    const question = await sendMessage(chat.id, sara.id, 'Is the lift fixed?');
    await sendMessage(chat.id, omar.id, 'Yes', question.id);

    const page = await listMessages(chat.id, sara.id);
    expect(page.messages[1].replyTo).toMatchObject({ body: 'Is the lift fixed?' });

    const other = await startDirectChat(workspace.id, sara.id, admin.id);
    await expect(sendMessage(other.id, sara.id, 'Hi', question.id)).rejects.toBeInstanceOf(
      ChatError,
    );
  });
});

describe('editMessage', () => {
  it('lets the author edit within 15 minutes and marks it edited', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Helo');

    await editMessage(chat.id, message.id, sara.id, 'Hello', later(message.createdAt, 10));

    const [row] = (await listMessages(chat.id, omar.id)).messages;
    expect(row.body).toBe('Hello');
    expect(row.editedAt).not.toBeNull();
  });

  it('refuses other people and late edits', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Helo');

    await expect(
      editMessage(chat.id, message.id, omar.id, 'Hacked', message.createdAt),
    ).rejects.toBeInstanceOf(ChatError);
    await expect(
      editMessage(chat.id, message.id, sara.id, 'Hello', later(message.createdAt, 16)),
    ).rejects.toBeInstanceOf(ChatError);
  });
});

describe('deleting', () => {
  it('deletes for everyone within an hour, wiping the text and reactions', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Wrong chat');
    await reactToMessage(chat.id, message.id, omar.id, '😂');

    await deleteMessageForEveryone(chat.id, message.id, sara.id, later(message.createdAt, 30));

    const [row] = (await listMessages(chat.id, omar.id)).messages;
    expect(row.deletedAt).not.toBeNull();
    expect(row.body).toBe('');
    expect(row.reactions).toEqual([]);
  });

  it('refuses deleting for everyone after an hour or by someone else', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Old');

    await expect(
      deleteMessageForEveryone(chat.id, message.id, sara.id, later(message.createdAt, 61)),
    ).rejects.toBeInstanceOf(ChatError);
    await expect(
      deleteMessageForEveryone(chat.id, message.id, omar.id, message.createdAt),
    ).rejects.toBeInstanceOf(ChatError);
  });

  it('hides a message only for the person who deletes it for themselves', async () => {
    const { workspace, sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Spam');

    await deleteMessageForMe(chat.id, message.id, omar.id);

    expect(await bodiesFor(chat.id, omar.id)).toEqual([]);
    expect(await bodiesFor(chat.id, sara.id)).toEqual(['Spam']);
    expect(await countUnreadMessages(workspace.id, omar.id)).toBe(0);
  });
});

describe('reactToMessage', () => {
  it('keeps one reaction per person, replaces it, and removes it', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Party at 8');

    await reactToMessage(chat.id, message.id, omar.id, '👍');
    await reactToMessage(chat.id, message.id, omar.id, '🎉');
    let [row] = (await listMessages(chat.id, sara.id)).messages;
    expect(row.reactions.map((reaction) => reaction.emoji)).toEqual(['🎉']);

    await reactToMessage(chat.id, message.id, omar.id, null);
    [row] = (await listMessages(chat.id, sara.id)).messages;
    expect(row.reactions).toEqual([]);
  });

  it('refuses unknown emojis', async () => {
    const { sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Hi');

    await expect(reactToMessage(chat.id, message.id, omar.id, '<script>')).rejects.toBeInstanceOf(
      ChatError,
    );
  });
});

describe('stars', () => {
  it('toggles a personal star and lists starred messages', async () => {
    const { workspace, sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Wifi password: nile2026');

    expect(await toggleStar(chat.id, message.id, omar.id)).toBe(true);
    const starred = await listStarredMessages(workspace.id, omar.id);
    expect(starred.map((row) => row.body)).toEqual(['Wifi password: nile2026']);
    expect(await listStarredMessages(workspace.id, sara.id)).toEqual([]);

    expect(await toggleStar(chat.id, message.id, omar.id)).toBe(false);
    expect(await listStarredMessages(workspace.id, omar.id)).toEqual([]);
  });
});

describe('forwardMessage', () => {
  it('copies the message, marked forwarded, into chats you are part of', async () => {
    const { workspace, admin, sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Meeting at 6');
    const toAdmin = await startDirectChat(workspace.id, omar.id, admin.id);

    await forwardMessage(workspace.id, chat.id, message.id, omar.id, [toAdmin.id]);

    const [copy] = (await listMessages(toAdmin.id, admin.id)).messages;
    expect(copy).toMatchObject({ body: 'Meeting at 6', forwarded: true, authorId: omar.id });
  });

  it('refuses chats you are not in', async () => {
    const { workspace, admin, sara, omar, chat } = await directChat();
    const message = await sendMessage(chat.id, sara.id, 'Meeting at 6');
    const notMine = await startDirectChat(workspace.id, sara.id, admin.id);

    await expect(
      forwardMessage(workspace.id, chat.id, message.id, omar.id, [notMine.id]),
    ).rejects.toBeInstanceOf(ChatError);
    expect(await prisma.chatMessage.count({ where: { conversationId: notMine.id } })).toBe(0);
  });
});

describe('sendLocationMessage', () => {
  const tower = { latitude: 30.0459, longitude: 31.2243, accuracyMeters: 12 };

  it('shares a location that forwards with it', async () => {
    const { workspace, admin, sara, omar, chat } = await directChat();
    const message = await sendLocationMessage(chat.id, sara.id, tower);

    const [row] = (await listMessages(chat.id, omar.id)).messages;
    expect(row).toMatchObject({ kind: 'LOCATION', location: tower });

    const toAdmin = await startDirectChat(workspace.id, omar.id, admin.id);
    await forwardMessage(workspace.id, chat.id, message.id, omar.id, [toAdmin.id]);
    const [copy] = (await listMessages(toAdmin.id, admin.id)).messages;
    expect(copy).toMatchObject({ kind: 'LOCATION', forwarded: true, location: tower });
  });

  it('refuses impossible coordinates', async () => {
    const { sara, chat } = await directChat();

    await expect(
      sendLocationMessage(chat.id, sara.id, { latitude: 120, longitude: 0 }),
    ).rejects.toBeInstanceOf(ChatError);
  });
});
