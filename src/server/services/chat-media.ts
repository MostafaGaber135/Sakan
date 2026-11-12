import 'server-only';
import { prisma } from '@/server/db';
import { deleteFile, describeFile } from '@/server/storage';
import {
  acceptsContentType,
  baseContentType,
  cleanFileName,
  isChatMediaPath,
  MEDIA_RULES,
  type MediaKind,
} from '@/lib/chat-media';
import { ChatError, visibleTo } from './chat';
import { afterSending, assertReplyTarget, insertMessage } from './chat-messages';

const NOT_THIS_CHAT = 'That upload does not belong to this chat.';
const UPLOAD_MISSING = 'The upload could not be found. Try again.';
const NOT_ALLOWED = 'This file type or size is not allowed.';
const DEFAULT_FILE_NAME = 'file';

export type MediaUpload = {
  pathname: string;
  kind: MediaKind;
  fileName: string;
  caption: string;
  width?: number;
  height?: number;
  durationMs?: number;
  replyToId?: string;
};

/** The stored file behind an upload, when it is new, in place and of the claimed kind and size. */
async function verifiedUpload(chatId: string, upload: MediaUpload) {
  if (!isChatMediaPath(chatId, upload.pathname)) {
    throw new ChatError(NOT_THIS_CHAT);
  }
  if ((await prisma.chatMedia.count({ where: { pathname: upload.pathname } })) > 0) {
    throw new ChatError(NOT_THIS_CHAT);
  }
  const stored = await describeFile(upload.pathname);
  if (!stored) {
    throw new ChatError(UPLOAD_MISSING);
  }
  const rule = MEDIA_RULES[upload.kind];
  if (!acceptsContentType(upload.kind, stored.contentType) || stored.sizeBytes > rule.maxBytes) {
    await deleteFile(upload.pathname);
    throw new ChatError(NOT_ALLOWED);
  }
  return stored;
}

export async function sendMediaMessage(chatId: string, authorId: string, upload: MediaUpload) {
  const stored = await verifiedUpload(chatId, upload);
  await assertReplyTarget(chatId, upload.replyToId);

  return prisma.$transaction(async (transaction) => {
    const message = await insertMessage(transaction, chatId, authorId, {
      kind: upload.kind,
      body: upload.caption,
      replyToId: upload.replyToId,
      media: {
        pathname: upload.pathname,
        contentType: baseContentType(stored.contentType),
        sizeBytes: stored.sizeBytes,
        fileName: cleanFileName(upload.fileName, DEFAULT_FILE_NAME),
        width: upload.width,
        height: upload.height,
        durationMs: upload.durationMs,
      },
    });
    await afterSending(transaction, chatId, authorId, message.createdAt);
    return message;
  });
}

/** A message's file, when the member can see that message and it was not deleted. */
export async function findMediaForMember(
  workspaceId: string,
  chatId: string,
  messageId: string,
  userId: string,
) {
  return prisma.chatMedia.findFirst({
    where: {
      messageId,
      message: {
        conversationId: chatId,
        deletedAt: null,
        hiddenFor: { none: { userId } },
        conversation: visibleTo(workspaceId, userId),
      },
    },
  });
}
