'use client';

import { useState } from 'react';
import { upload } from '@vercel/blob/client';
import {
  acceptsContentType,
  chatMediaFolder,
  formatFileSize,
  MEDIA_RULES,
  type MediaKind,
} from '@/lib/chat-media';
import { extensionFor, prepareMedia } from '@/lib/media-prep';
import { chatUploadPath } from '@/lib/paths';
import { sendMediaMessageAction } from '@/server/actions/chat';
import { useDictionary } from '@/components/i18n/locale-provider';

/** Above this size the upload goes in parts, which survives a flaky connection better. */
const MULTIPART_FROM_BYTES = 8 * 1024 * 1024;

export type SendProgress = { phase: 'compressing' | 'uploading'; percent: number } | null;

type SendOptions = { caption: string; replyToId?: string; durationMs?: number };

/** Prepares, uploads and sends one attachment; resolves to an error message or null. */
export function useMediaSender(workspaceId: string, chatId: string) {
  const text = useDictionary().chat.media;
  const [progress, setProgress] = useState<SendProgress>(null);

  async function uploadPrepared(
    kind: MediaKind,
    blob: Blob,
    contentType: string,
    fileName: string,
  ) {
    const pathname = `${chatMediaFolder(chatId)}${crypto.randomUUID()}.${extensionFor(contentType, fileName)}`;
    setProgress({ phase: 'uploading', percent: 0 });
    await upload(pathname, blob, {
      access: 'private',
      handleUploadUrl: chatUploadPath(workspaceId, chatId),
      clientPayload: JSON.stringify({ kind }),
      contentType,
      multipart: blob.size > MULTIPART_FROM_BYTES,
      onUploadProgress: ({ percentage }) =>
        setProgress({ phase: 'uploading', percent: Math.round(percentage) }),
    });
    return pathname;
  }

  async function send(file: File, kind: MediaKind, options: SendOptions): Promise<string | null> {
    try {
      setProgress({ phase: 'compressing', percent: 0 });
      const prepared = await prepareMedia(file, kind, (percent) =>
        setProgress({ phase: 'compressing', percent }),
      );
      const rule = MEDIA_RULES[kind];
      if (prepared.blob.size > rule.maxBytes) {
        return text.tooLarge(formatFileSize(rule.maxBytes));
      }
      if (!acceptsContentType(kind, prepared.contentType)) {
        return text.notAllowed;
      }
      const pathname = await uploadPrepared(
        kind,
        prepared.blob,
        prepared.contentType,
        prepared.fileName,
      );
      const result = await sendMediaMessageAction(workspaceId, chatId, {
        pathname,
        kind,
        fileName: prepared.fileName,
        caption: options.caption,
        width: prepared.width,
        height: prepared.height,
        durationMs: options.durationMs ?? prepared.durationMs,
        replyToId: options.replyToId,
      });
      return result.error ?? null;
    } catch {
      return text.uploadFailed;
    } finally {
      setProgress(null);
    }
  }

  return { send, progress };
}
