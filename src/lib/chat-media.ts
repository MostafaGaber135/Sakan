const MEGABYTE = 1024 * 1024;

export const MEDIA_KINDS = ['IMAGE', 'VIDEO', 'AUDIO', 'FILE'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** What each kind accepts. Images are compressed in the browser first; videos when it can. */
export const MEDIA_RULES: Record<MediaKind, { maxBytes: number; contentTypes: readonly string[] }> =
  {
    IMAGE: {
      maxBytes: 16 * MEGABYTE,
      contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    },
    VIDEO: {
      maxBytes: 100 * MEGABYTE,
      contentTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
    },
    AUDIO: {
      maxBytes: 16 * MEGABYTE,
      contentTypes: [
        'audio/webm',
        'audio/ogg',
        'audio/mp4',
        'audio/mpeg',
        'audio/aac',
        'audio/wav',
        'audio/x-m4a',
      ],
    },
    FILE: {
      maxBytes: 100 * MEGABYTE,
      contentTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'text/csv',
        'application/zip',
        'application/octet-stream',
      ],
    },
  };

export const FILE_NAME_MAX_LENGTH = 200;

export function isMediaKind(value: string): value is MediaKind {
  return (MEDIA_KINDS as readonly string[]).includes(value);
}

/** The base type without parameters: "audio/webm;codecs=opus" is "audio/webm". */
export function baseContentType(contentType: string) {
  return contentType.split(';')[0].trim().toLowerCase();
}

export function acceptsContentType(kind: MediaKind, contentType: string) {
  return MEDIA_RULES[kind].contentTypes.includes(baseContentType(contentType));
}

/** Where a chat's uploads live; the upload token is only issued for paths under it. */
export function chatMediaFolder(chatId: string) {
  return `chats/${chatId}/media/`;
}

const UPLOAD_NAME = /^[a-zA-Z0-9-]{8,64}\.[a-z0-9]{1,8}$/;

export function isChatMediaPath(chatId: string, pathname: string) {
  const folder = chatMediaFolder(chatId);
  return pathname.startsWith(folder) && UPLOAD_NAME.test(pathname.slice(folder.length));
}

/** Keeps a readable name for downloads without path separators or control characters. */
export function cleanFileName(name: string, fallback: string) {
  const cleaned = name
    .replace(/[\\/]/g, '_')
    .replace(/\p{Cc}/gu, '')
    .trim()
    .slice(0, FILE_NAME_MAX_LENGTH);
  return cleaned || fallback;
}

/** Only these open in the browser; everything else downloads, so nothing runs on our origin. */
const INLINE_TYPES = new Set([
  ...MEDIA_RULES.IMAGE.contentTypes,
  ...MEDIA_RULES.VIDEO.contentTypes,
  ...MEDIA_RULES.AUDIO.contentTypes,
  'application/pdf',
]);

export function servesInline(contentType: string) {
  return INLINE_TYPES.has(baseContentType(contentType));
}

/** A Content-Disposition value that keeps non-Latin file names intact. */
export function contentDisposition(fileName: string, inline: boolean) {
  const type = inline ? 'inline' : 'attachment';
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'");
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

type MediaLabels = { photo: string; video: string; voice: string; file: (name: string) => string };

/** How a media message reads in previews and quotes: "Photo", "Voice message", a file name. */
export function mediaSummary(kind: MediaKind, fileName: string, labels: MediaLabels) {
  switch (kind) {
    case 'IMAGE':
      return labels.photo;
    case 'VIDEO':
      return labels.video;
    case 'AUDIO':
      return labels.voice;
    case 'FILE':
      return labels.file(fileName);
  }
}

export type SizeUnits = { bytes: string; kilobytes: string; megabytes: string };

export const ENGLISH_SIZE_UNITS: SizeUnits = { bytes: 'B', kilobytes: 'KB', megabytes: 'MB' };

/** Units come from the reader's dictionary; a Latin "KB" would flip to the front in Arabic. */
export function formatFileSize(bytes: number, units: SizeUnits = ENGLISH_SIZE_UNITS) {
  if (bytes < 1024) {
    return `${bytes} ${units.bytes}`;
  }
  if (bytes < MEGABYTE) {
    return `${Math.round(bytes / 1024)} ${units.kilobytes}`;
  }
  return `${(bytes / MEGABYTE).toFixed(1)} ${units.megabytes}`;
}

export function formatDuration(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
