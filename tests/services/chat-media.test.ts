import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { deleteFile, describeFile } from '@/server/storage';
import { ChatError, startDirectChat } from '@/server/services/chat';
import { findMediaForMember, sendMediaMessage } from '@/server/services/chat-media';
import {
  deleteMessageForEveryone,
  forwardMessage,
  listMessages,
} from '@/server/services/chat-messages';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

vi.mock('@/server/storage', () => ({
  storeFile: vi.fn(async (pathname: string) => pathname),
  readFile: vi.fn(),
  readFilePart: vi.fn(),
  describeFile: vi.fn(),
  deleteFile: vi.fn(async () => undefined),
}));

const MEGABYTE = 1024 * 1024;

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(deleteFile).mockClear();
  vi.mocked(describeFile).mockResolvedValue({ sizeBytes: 2 * MEGABYTE, contentType: 'image/jpeg' });
});

async function directChat() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: sara } = await addMember(workspace.id, 'sara@test.com');
  const chat = await startDirectChat(workspace.id, admin.id, sara.id);
  return { workspace, admin, sara, chat };
}

function photo(chatId: string, name = '0b8f7f1c-2b1e-4c55.jpg') {
  return {
    pathname: `chats/${chatId}/media/${name}`,
    kind: 'IMAGE' as const,
    fileName: 'IMG_0042.jpg',
    caption: 'The leak',
    width: 1600,
    height: 1200,
  };
}

describe('sendMediaMessage', () => {
  it('turns a verified upload into a message with its file details', async () => {
    const { workspace, admin, sara, chat } = await directChat();

    const message = await sendMediaMessage(chat.id, admin.id, photo(chat.id));

    const [row] = (await listMessages(chat.id, sara.id)).messages;
    expect(row).toMatchObject({ kind: 'IMAGE', body: 'The leak' });
    expect(row.media).toMatchObject({ contentType: 'image/jpeg', sizeBytes: 2 * MEGABYTE });
    expect(await findMediaForMember(workspace.id, chat.id, message.id, sara.id)).not.toBeNull();
  });

  it('refuses uploads from another chat, missing files and reused paths', async () => {
    const { workspace, admin, chat } = await directChat();
    const other = await startDirectChat(
      workspace.id,
      admin.id,
      (await addMember(workspace.id, 'omar@test.com')).user.id,
    );

    await expect(sendMediaMessage(chat.id, admin.id, photo(other.id))).rejects.toBeInstanceOf(
      ChatError,
    );

    vi.mocked(describeFile).mockResolvedValueOnce(null);
    await expect(sendMediaMessage(chat.id, admin.id, photo(chat.id))).rejects.toBeInstanceOf(
      ChatError,
    );

    await sendMediaMessage(chat.id, admin.id, photo(chat.id));
    await expect(sendMediaMessage(chat.id, admin.id, photo(chat.id))).rejects.toBeInstanceOf(
      ChatError,
    );
  });

  it('deletes and refuses a file whose real type or size breaks the rules', async () => {
    const { admin, chat } = await directChat();
    vi.mocked(describeFile).mockResolvedValueOnce({ sizeBytes: 100, contentType: 'text/html' });

    await expect(sendMediaMessage(chat.id, admin.id, photo(chat.id))).rejects.toBeInstanceOf(
      ChatError,
    );
    expect(deleteFile).toHaveBeenCalledWith(photo(chat.id).pathname);

    vi.mocked(describeFile).mockResolvedValueOnce({
      sizeBytes: 17 * MEGABYTE,
      contentType: 'image/jpeg',
    });
    await expect(
      sendMediaMessage(chat.id, admin.id, photo(chat.id, 'a1b2c3d4-e5f6.jpg')),
    ).rejects.toBeInstanceOf(ChatError);
  });
});

describe('media access and deletion', () => {
  it('hides the file from people outside the chat', async () => {
    const { workspace, admin, chat } = await directChat();
    const { user: outsider } = await addMember(workspace.id, 'omar@test.com');
    const message = await sendMediaMessage(chat.id, admin.id, photo(chat.id));

    expect(await findMediaForMember(workspace.id, chat.id, message.id, outsider.id)).toBeNull();
  });

  it('keeps the stored file while a forwarded copy still uses it', async () => {
    const { workspace, admin, sara, chat } = await directChat();
    const message = await sendMediaMessage(chat.id, admin.id, photo(chat.id));
    const toSelf = await startDirectChat(
      workspace.id,
      admin.id,
      (await addMember(workspace.id, 'omar@test.com')).user.id,
    );
    await forwardMessage(workspace.id, chat.id, message.id, admin.id, [toSelf.id]);

    await deleteMessageForEveryone(chat.id, message.id, admin.id);
    expect(deleteFile).not.toHaveBeenCalled();
    expect(await findMediaForMember(workspace.id, chat.id, message.id, sara.id)).toBeNull();

    const [copy] = (await listMessages(toSelf.id, admin.id)).messages;
    await deleteMessageForEveryone(toSelf.id, copy.id, admin.id);
    expect(deleteFile).toHaveBeenCalledWith(photo(chat.id).pathname);
    expect(await prisma.chatMedia.count()).toBe(0);
  });
});
